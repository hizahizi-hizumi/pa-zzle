import { requestFullSend } from "@/features/records/sync/record-sync-state";
import type { SyncRejection } from "@/features/records/sync/sync-contract";
import { type BrowserStorage, listStoredItems } from "@/lib/browser-storage";

export type PlayHistoryKind = SyncRejection["kind"];

const UNSENT_MARK_KEY_PREFIX = "pa-zzle.unsent.v1:";
const WAITING = "waiting";
const REJECTED = "rejected";

function toKindPrefix(kind: PlayHistoryKind): string {
  return `${UNSENT_MARK_KEY_PREFIX}${kind}:`;
}

/** 読む側は印を本体より先に読むので、本体を保存した後に呼ぶ。 */
export function markUnsent(
  kind: PlayHistoryKind,
  key: string,
  storage: BrowserStorage,
): void {
  // 変わるたびに別のキーへ書く。1つのキーを書き換えると、ほかのタブが前の状態を送り終えたときに、
  // 変わった後の印ごと消すことがある。
  const change = Math.random().toString(36).slice(2);
  try {
    storage.setItem(`${toKindPrefix(kind)}${change}:${key}`, WAITING);
  } catch {
    requestFullSend(storage);
  }
}

export type UnsentMark = {
  storageKey: string;
  key: string;
  isRejected: boolean;
};

export function listUnsentMarks(
  kind: PlayHistoryKind,
  storage: BrowserStorage,
): UnsentMark[] {
  const prefix = toKindPrefix(kind);
  return listStoredItems(storage, prefix).map(({ key: storageKey, value }) => ({
    storageKey,
    key: storageKey.slice(storageKey.indexOf(":", prefix.length) + 1),
    isRejected: value === REJECTED,
  }));
}

export function listUnsentKeys(
  kind: PlayHistoryKind,
  storage: BrowserStorage,
): string[] {
  return [
    ...new Set(
      listUnsentMarks(kind, storage)
        .filter(({ isRejected }) => !isRejected)
        .map(({ key }) => key),
    ),
  ];
}

/** 送る前に読んだ印を渡す。送った後に付いた印は残る。 */
export function settleUnsentMarks(
  marks: readonly UnsentMark[],
  result: "sent" | "rejected",
  storage: BrowserStorage,
): void {
  for (const { storageKey } of marks) {
    storage.removeItem(storageKey);
    if (result === "rejected") {
      try {
        storage.setItem(storageKey, REJECTED);
      } catch {
        // 印が無くても、次の全件の送り直しで送る。
      }
    }
  }
}
