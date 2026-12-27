import {
  isSyncCursor,
  type SyncCursor,
} from "@pa-zzle/shared/records/sync-contract";
import {
  isNonEmptyString,
  isNonNegativeFiniteNumber,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import { type BrowserStorage, parseStoredJson } from "@/lib/browser-storage";

export const RECORD_SYNC_STATE_KEY = "pa-zzle.record-sync.v1";

// 送り直している途中で初めからの送り直しを頼まれたことを、ほかのタブからでも見分けられるよう、途中の間は別の値にする。
// どちらも時刻より短いので、保存領域がいっぱいでも書ける。
export const FULL_SEND_REQUESTED = 0;
export const FULL_SEND_RUNNING = 1;

const FULL_SEND_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000;

/** 全件の送り直しで、送り終えたところまでの、並べ替えた鍵。 */
export type FullSendProgress = { record: string; attempt: string };

export type RecordSyncState = {
  ownerUserId: string;
  epoch: string;
  cursor: SyncCursor;
  /** 偽なら、ほかの端末で遊んだ履歴の一部が、まだこの端末に無い。 */
  isCaughtUp: boolean;
  /** 最後に送り終えた全件の送り直しを始めた時刻か、`FULL_SEND_REQUESTED`・`FULL_SEND_RUNNING`。 */
  fullySentAt: number;
  fullSendProgress: FullSendProgress | null;
};

export const syncCursorStart: SyncCursor = { records: 0, attempts: 0 };

function isFullSendProgress(value: unknown): value is FullSendProgress {
  return (
    isRecordObject(value) &&
    typeof value.record === "string" &&
    typeof value.attempt === "string"
  );
}

function isRecordSyncState(value: unknown): value is RecordSyncState {
  return (
    isRecordObject(value) &&
    isNonEmptyString(value.ownerUserId) &&
    typeof value.epoch === "string" &&
    isSyncCursor(value.cursor) &&
    typeof value.isCaughtUp === "boolean" &&
    isNonNegativeFiniteNumber(value.fullySentAt) &&
    (value.fullSendProgress === null ||
      isFullSendProgress(value.fullSendProgress))
  );
}

export function parseRecordSyncState(
  stored: string | null,
): RecordSyncState | null {
  const parsed = stored === null ? null : parseStoredJson(stored);
  return isRecordSyncState(parsed) ? parsed : null;
}

export function readRecordSyncState(
  storage: BrowserStorage,
): RecordSyncState | null {
  return parseRecordSyncState(storage.getItem(RECORD_SYNC_STATE_KEY));
}

export function saveRecordSyncState(
  state: RecordSyncState,
  storage: BrowserStorage,
): "saved" | "failed" {
  try {
    storage.setItem(RECORD_SYNC_STATE_KEY, JSON.stringify(state));
    return "saved";
  } catch {
    return "failed";
  }
}

export function isFullSendDue(
  { fullySentAt }: RecordSyncState,
  now: number,
): boolean {
  // 端末の時計が進んでいた間に送り終えていると、時計が直っても長く送り直さなくなる。
  return fullySentAt > now || now - fullySentAt >= FULL_SEND_INTERVAL_MS;
}

export function requestFullSend(storage: BrowserStorage): void {
  const state = readRecordSyncState(storage);
  if (state) {
    saveRecordSyncState(
      { ...state, fullySentAt: FULL_SEND_REQUESTED, fullSendProgress: null },
      storage,
    );
  }
}
