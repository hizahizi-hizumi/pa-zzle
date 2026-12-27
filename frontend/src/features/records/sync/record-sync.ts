import { subscribePlayEnded } from "@/features/records/play-ended";
import {
  announcePlayHistoryImport,
  publishImportedPlayHistory,
  releaseReservedSpace,
} from "@/features/records/sync/play-history-import";
import {
  type RecordSyncOutcome,
  runRecordSync,
  SYNC_ENVELOPE_BYTES,
} from "@/features/records/sync/record-sync-run";
import {
  parseRecordSyncState,
  RECORD_SYNC_STATE_KEY,
  readRecordSyncState,
} from "@/features/records/sync/record-sync-state";
import {
  notifyRecordSyncStatusChanged,
  setRecordSyncProblem,
  waitForPlayHistory,
} from "@/features/records/sync/record-sync-status";
import { createResendablePost } from "@/features/records/sync/resendable-post";
import {
  hasSendItems,
  listUnsentHistory,
  takeSendBatch,
} from "@/features/records/sync/send-queue";
import { SYNC_ITEMS_MAX } from "@/features/records/sync/sync-contract";
import { postSync } from "@/features/records/sync/sync-transport";
import { type BrowserStorage, getDefaultStorage } from "@/lib/browser-storage";
import {
  isDocumentVisible,
  subscribeDocumentVisibility,
} from "@/lib/document-visibility";
import { scheduleIdleTask } from "@/lib/idle-task";

const LOCK_NAME = "pa-zzle.record-sync";
const LOCK_WAIT_MS = 60_000;
const PLAY_ENDED_WAIT_MS = 3_000;
// ほかのタブが続けて取り込むページをまとめて画面に見せる。
const OTHER_TAB_PAGE_WAIT_MS = 500;
const RETRY_WAITS_MS = [30_000, 2 * 60_000, 10 * 60_000] as const;
// ブラウザは、閉じた後も送る本文を合わせて 64KB までに限る。
const KEEPALIVE_BODY_MAX_BYTES = 60 * 1024;

async function runInOneTab(
  task: () => Promise<RecordSyncOutcome>,
): Promise<RecordSyncOutcome> {
  if (!navigator.locks) {
    return task();
  }
  let hasStarted = false;
  try {
    return await navigator.locks.request(
      LOCK_NAME,
      { signal: AbortSignal.timeout(LOCK_WAIT_MS) },
      () => {
        hasStarted = true;
        return task();
      },
    );
  } catch (error) {
    if (hasStarted) {
      throw error;
    }
    // 止められた背後のタブがロックを持ち続けることがある。重ねて送っても、記録は1件のままになる。
    return task();
  }
}

/** 戻り値を呼ぶまで、履歴と試行をサーバーと合わせ続ける。 */
export function startRecordSync(
  storage: BrowserStorage | null = getDefaultStorage(),
): () => void {
  if (!storage) {
    return function stopNothing() {};
  }
  const available = storage;
  let lastOutcome: RecordSyncOutcome | null = null;
  let failureCount = 0;
  let isRunning = false;
  let isRequested = false;
  let timer: number | undefined;
  let publishTimer: number | undefined;
  const { post, giveUpIfStalled, resetPatience } =
    createResendablePost(postSync);

  function requestSyncAfter(waitMs: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(requestSync, waitMs);
  }

  function settle(outcome: RecordSyncOutcome) {
    lastOutcome = outcome;
    if (outcome !== "unreachable") {
      failureCount = 0;
      resetPatience();
      setRecordSyncProblem(
        outcome === "login-required" || outcome === "owner-mismatch"
          ? outcome
          : null,
      );
      return;
    }
    requestSyncAfter(
      RETRY_WAITS_MS[Math.min(failureCount, RETRY_WAITS_MS.length - 1)] ?? 0,
    );
    failureCount += 1;
  }

  async function run() {
    isRunning = true;
    try {
      while (isRequested) {
        isRequested = false;
        window.clearTimeout(timer);
        settle(await runInOneTab(() => runRecordSync(available, post)));
      }
    } catch {
      settle("unreachable");
    } finally {
      isRunning = false;
    }
  }

  function requestSync() {
    // 同じ版の間は、送り方が受け付けられるようにならない。
    if (lastOutcome === "incompatible") {
      return;
    }
    isRequested = true;
    if (!isRunning) {
      void run();
    }
  }

  function syncWithoutStalling() {
    requestSync();
    giveUpIfStalled();
  }

  /** 返事を見ないので、届いていても印は残る。 */
  function sendBeforeLeaving() {
    const state = readRecordSyncState(available);
    if (!state || lastOutcome !== "synced") {
      return;
    }
    const { batch } = takeSendBatch(
      listUnsentHistory(available),
      {
        itemsMax: SYNC_ITEMS_MAX,
        bytesMax: KEEPALIVE_BODY_MAX_BYTES - SYNC_ENVELOPE_BYTES,
      },
      available,
    );
    if (hasSendItems(batch)) {
      void postSync(
        {
          ownerUserId: state.ownerUserId,
          records: batch.record.map(({ value }) => value),
          attempts: batch.attempt.map(({ value }) => value),
          cursor: state.cursor,
        },
        { keepalive: true },
      );
    }
  }

  /** ほかのタブが取り込んだ分は、このタブの送受信では届かない。 */
  function followOtherTab({ key, oldValue, newValue }: StorageEvent) {
    if (key !== RECORD_SYNC_STATE_KEY) {
      return;
    }
    notifyRecordSyncStatusChanged();
    const before = parseRecordSyncState(oldValue);
    const after = parseRecordSyncState(newValue);
    // 途中で取り込みをやめたタブは、保存できた分があっても目印を進めない。
    if (
      before?.cursor.records !== after?.cursor.records ||
      before?.cursor.attempts !== after?.cursor.attempts ||
      before?.isCaughtUp !== after?.isCaughtUp
    ) {
      if (after?.isCaughtUp === false) {
        waitForPlayHistory();
      }
      announcePlayHistoryImport();
      window.clearTimeout(publishTimer);
      publishTimer = window.setTimeout(
        () => publishImportedPlayHistory(available),
        OTHER_TAB_PAGE_WAIT_MS,
      );
    }
  }

  function handleOnline() {
    failureCount = 0;
    syncWithoutStalling();
  }

  try {
    releaseReservedSpace(available);
  } catch {
    return function stopNothing() {};
  }
  // 最初の送受信を始める前に描く画面にも、履歴が揃っていないことを伝える。
  waitForPlayHistory();
  const cancelFirstSync = scheduleIdleTask(requestSync);
  const unsubscribePlayEnded = subscribePlayEnded(() =>
    requestSyncAfter(PLAY_ENDED_WAIT_MS),
  );
  const unsubscribeVisibility = subscribeDocumentVisibility(() => {
    if (isDocumentVisible()) {
      syncWithoutStalling();
    } else {
      sendBeforeLeaving();
    }
  });
  window.addEventListener("online", handleOnline);
  window.addEventListener("storage", followOtherTab);
  return function stop() {
    cancelFirstSync();
    unsubscribePlayEnded();
    unsubscribeVisibility();
    window.removeEventListener("online", handleOnline);
    window.removeEventListener("storage", followOtherTab);
    window.clearTimeout(timer);
    window.clearTimeout(publishTimer);
  };
}
