import {
  type RecordSyncState,
  readRecordSyncState,
} from "@/features/records/sync/record-sync-state";
import { getDefaultStorage } from "@/lib/browser-storage";

type RecordSyncProblem = "login-required" | "owner-mismatch";

const HISTORY_WAIT_MS = 5_000;

let problem: RecordSyncProblem | null = null;
let historyWaitTimer: number | undefined;
let isHistoryIncomplete = false;
const listeners = new Set<() => void>();

/** 端末に書き留めた送受信の状態を変えた後にも呼ぶ。 */
export function notifyRecordSyncStatusChanged(): void {
  isHistoryIncomplete = isRestMissing();
  for (const listener of listeners) {
    listener();
  }
}

export function setRecordSyncProblem(next: RecordSyncProblem | null): void {
  problem = next;
  notifyRecordSyncStatusChanged();
}

/** 返事が来ないまま待ち続けないよう、続きが届くたびに呼び直す。 */
export function waitForPlayHistory(): void {
  window.clearTimeout(historyWaitTimer);
  historyWaitTimer = window.setTimeout(
    stopWaitingForPlayHistory,
    HISTORY_WAIT_MS,
  );
  notifyRecordSyncStatusChanged();
}

export function stopWaitingForPlayHistory(): void {
  window.clearTimeout(historyWaitTimer);
  historyWaitTimer = undefined;
  notifyRecordSyncStatusChanged();
}

export function subscribeRecordSyncStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getRecordSyncProblem(): RecordSyncProblem | null {
  return problem;
}

function readDefaultRecordSyncState(): RecordSyncState | null {
  const storage = getDefaultStorage();
  try {
    return storage && readRecordSyncState(storage);
  } catch {
    return null;
  }
}

function isRestMissing(): boolean {
  const state = readDefaultRecordSyncState();
  return state ? !state.isCaughtUp : historyWaitTimer !== undefined;
}

/** ほかのタブの書き込みが、このタブに知らされるより先に見えないよう、最後に知らせたときの値を返す。 */
export function isPlayHistoryIncomplete(): boolean {
  return isHistoryIncomplete;
}

/** 端末に無い履歴の残りが、すぐに届く見込みの間だけ真になる。 */
export function isWaitingForPlayHistory(): boolean {
  return historyWaitTimer !== undefined && isRestMissing();
}

/** 開いて最初の返事か、取り込みの続きを待つ間だけ真になる。待つ時間には上限がある。 */
export function isAwaitingPlayHistoryReply(): boolean {
  return historyWaitTimer !== undefined;
}

/** まだサーバーと送受信していなければ null。 */
export function readRecordOwnerId(): string | null {
  return readDefaultRecordSyncState()?.ownerUserId ?? null;
}

export const _private = {
  HISTORY_WAIT_MS,
  reset() {
    stopWaitingForPlayHistory();
    setRecordSyncProblem(null);
  },
};
