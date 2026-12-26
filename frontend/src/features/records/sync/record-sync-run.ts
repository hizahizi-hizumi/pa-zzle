import {
  announcePlayHistoryImport,
  importPlayHistory,
  publishImportedPlayHistory,
} from "@/features/records/sync/play-history-import";
import {
  FULL_SEND_REQUESTED,
  FULL_SEND_RUNNING,
  isFullSendDue,
  type RecordSyncState,
  readRecordSyncState,
  saveRecordSyncState,
  syncCursorStart,
} from "@/features/records/sync/record-sync-state";
import {
  notifyRecordSyncStatusChanged,
  stopWaitingForPlayHistory,
  waitForPlayHistory,
} from "@/features/records/sync/record-sync-status";
import {
  advanceFullSendProgress,
  emptySendBatch,
  hasSendItems,
  listAllHistory,
  listUnsentHistory,
  type SendBatch,
  type SendQueue,
  settleSendBatch,
  takeSendBatch,
} from "@/features/records/sync/send-queue";
import {
  SYNC_BODY_MAX_BYTES,
  SYNC_ITEMS_MAX,
  type SyncResponse,
} from "@/features/records/sync/sync-contract";
import type {
  PostSync,
  SyncFailure,
} from "@/features/records/sync/sync-transport";
import type { BrowserStorage } from "@/lib/browser-storage";

// 持ち主と取り込みの目印の分を空けておく。
export const SYNC_ENVELOPE_BYTES = 4 * 1024;

export type RecordSyncOutcome = "synced" | "storage-full" | SyncFailure;

type Exchanged = {
  kind: "exchanged";
  epoch: string;
  hasMore: boolean;
};

type Exchange = Exchanged | { kind: Exclude<RecordSyncOutcome, "synced"> };

function noteOwner(
  current: RecordSyncState | null,
  { userId, epoch }: SyncResponse,
): RecordSyncState {
  if (current === null || current.epoch !== epoch) {
    return {
      ownerUserId: userId,
      epoch,
      cursor: syncCursorStart,
      isCaughtUp: false,
      fullySentAt: FULL_SEND_REQUESTED,
      fullSendProgress: null,
    };
  }
  // 持ち主がほかの利用者へまとめられていたら、まとめた先の履歴を初めから取り込む。
  return current.ownerUserId === userId
    ? current
    : {
        ...current,
        ownerUserId: userId,
        cursor: syncCursorStart,
        isCaughtUp: false,
      };
}

/** 1往復ずつ、送ったことと取り込んだことを端末に書き留める。どこで止まっても、次は書き留めたところから続けられる。 */
export async function runRecordSync(
  storage: BrowserStorage,
  post: PostSync,
): Promise<RecordSyncOutcome> {
  let hasUnpublishedImport = false;

  async function publish() {
    if (hasUnpublishedImport) {
      hasUnpublishedImport = false;
      await publishImportedPlayHistory(storage);
    }
    notifyRecordSyncStatusChanged();
  }

  function saveReceived(
    noted: RecordSyncState,
    { cursor, hasMore }: SyncResponse["changes"],
  ): "saved" | "failed" {
    return saveRecordSyncState(
      { ...noted, cursor, isCaughtUp: !hasMore },
      storage,
    );
  }

  function giveUpRest() {
    const state = readRecordSyncState(storage);
    if (state && !state.isCaughtUp) {
      saveRecordSyncState({ ...state, isCaughtUp: true }, storage);
    }
  }

  async function exchange(batch: SendBatch): Promise<Exchange> {
    const sentState = readRecordSyncState(storage);
    // 送っている途中でブラウザのデータが消された。
    if (!sentState && hasSendItems(batch)) {
      return { kind: "unreachable" };
    }
    const reply = await post({
      ownerUserId: sentState?.ownerUserId ?? null,
      records: batch.record.map(({ value }) => value),
      attempts: batch.attempt.map(({ value }) => value),
      cursor: sentState?.cursor ?? syncCursorStart,
    });
    if (reply.kind !== "received") {
      return reply;
    }
    const { response } = reply;
    const current = readRecordSyncState(storage);
    // 待っている間に、ほかのタブが持ち主を決めたか、DB が戻されたことを書き留めている。
    if (
      current?.ownerUserId !== sentState?.ownerUserId ||
      current?.epoch !== sentState?.epoch
    ) {
      return { kind: "unreachable" };
    }

    const isRestored = current !== null && current.epoch !== response.epoch;
    const noted = noteOwner(current, response);
    if (noted !== current && saveRecordSyncState(noted, storage) === "failed") {
      return { kind: "storage-full" };
    }
    settleSendBatch(batch, response.rejected, storage);

    const { isComplete, hasChanged } = importPlayHistory(
      response.changes,
      storage,
    );
    let { hasMore } = response.changes;
    if (isRestored) {
      // 届いた分は戻される前の目印より後の分だけなので、初めから取り込み直す。
      hasMore = true;
    } else if (
      !isComplete ||
      saveReceived(noted, response.changes) === "failed"
    ) {
      giveUpRest();
      hasMore = false;
    }
    if (hasChanged) {
      hasUnpublishedImport = true;
      announcePlayHistoryImport();
    }
    if (hasMore) {
      waitForPlayHistory();
    }
    return { kind: "exchanged", epoch: noted.epoch, hasMore };
  }

  /** `unsent` を送り終え、取り込む分も無くなるまで往復する。 */
  async function exchangeAll(
    opened: Exchanged,
    unsent: SendQueue,
    { isFullSend }: { isFullSend: boolean },
  ): Promise<Exchange> {
    let { hasMore } = opened;
    let queue = unsent;
    let itemsMax = SYNC_ITEMS_MAX;
    while (hasMore || hasSendItems(queue)) {
      const { batch, rest } = takeSendBatch(
        queue,
        { itemsMax, bytesMax: SYNC_BODY_MAX_BYTES - SYNC_ENVELOPE_BYTES },
        storage,
      );
      if (!hasMore && !hasSendItems(batch)) {
        queue = rest;
        continue;
      }
      const exchanged = await exchange(batch);
      if (exchanged.kind === "too-large" && itemsMax > 1) {
        itemsMax = Math.floor(itemsMax / 2);
        continue;
      }
      if (exchanged.kind !== "exchanged") {
        return exchanged;
      }
      if (exchanged.epoch !== opened.epoch) {
        // 送っている途中で DB が戻された。次に初めから送り直す。
        return { kind: "unreachable" };
      }
      hasMore = exchanged.hasMore;
      const state = readRecordSyncState(storage);
      if (isFullSend && state?.fullySentAt === FULL_SEND_RUNNING) {
        saveRecordSyncState(
          {
            ...state,
            fullSendProgress: advanceFullSendProgress(
              state.fullSendProgress,
              batch,
            ),
          },
          storage,
        );
      }
      queue = rest;
      if (!hasMore) {
        await publish();
      }
    }
    return { ...opened, hasMore };
  }

  async function sync(): Promise<RecordSyncOutcome> {
    const startedAt = Date.now();
    if (readRecordSyncState(storage)?.isCaughtUp === false) {
      waitForPlayHistory();
    }
    // 持ち主の食い違いは、何も載せずに送っても 409 で分かる。
    let exchanged = await exchange(emptySendBatch);
    if (exchanged.kind !== "exchanged") {
      return exchanged.kind;
    }

    if (!exchanged.hasMore) {
      await publish();
    }

    const state = readRecordSyncState(storage);
    if (!state) {
      return "unreachable";
    }
    if (isFullSendDue(state, startedAt)) {
      saveRecordSyncState(
        { ...state, fullySentAt: FULL_SEND_RUNNING },
        storage,
      );
      exchanged = await exchangeAll(
        exchanged,
        listAllHistory(storage, state.fullSendProgress),
        { isFullSend: true },
      );
      if (exchanged.kind !== "exchanged") {
        return exchanged.kind;
      }
      // 最後の往復の後にも、もう一度頼まれていることがある。
      const latest = readRecordSyncState(storage);
      if (latest?.fullySentAt === FULL_SEND_RUNNING) {
        saveRecordSyncState(
          { ...latest, fullySentAt: startedAt, fullSendProgress: null },
          storage,
        );
      }
    }
    // 送り直しの続きから始めたときは、それより前に並ぶ、後から遊んだ分が残っている。
    exchanged = await exchangeAll(exchanged, listUnsentHistory(storage), {
      isFullSend: false,
    });
    return exchanged.kind === "exchanged" ? "synced" : exchanged.kind;
  }

  try {
    const outcome = await sync();
    if (outcome === "owner-mismatch" || outcome === "incompatible") {
      giveUpRest();
    }
    return outcome;
  } finally {
    await publish();
    stopWaitingForPlayHistory();
  }
}
