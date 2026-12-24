import {
  listPlayAttemptStartKeys,
  readPlayAttemptsByStartKey,
} from "@/features/records/play-attempt-storage";
import {
  listPlayRecordIds,
  readPlayRecordsById,
} from "@/features/records/storage";
import type { FullSendProgress } from "@/features/records/sync/record-sync-state";
import {
  SYNC_ITEM_MAX_BYTES,
  type SyncRejection,
} from "@/features/records/sync/sync-contract";
import {
  listUnsentKeys,
  listUnsentMarks,
  type PlayHistoryKind,
  settleUnsentMarks,
  type UnsentMark,
} from "@/features/records/sync/unsent-marks";
import type { BrowserStorage } from "@/lib/browser-storage";

/** まだ送っていない記録と試行の鍵を、送る順に並べたもの。 */
export type SendQueue = Record<PlayHistoryKind, readonly string[]>;

type SendItem = {
  kind: PlayHistoryKind;
  key: string;
  marks: readonly UnsentMark[];
  value: unknown;
};

export type SendBatch = Record<PlayHistoryKind, readonly SendItem[]>;

type SendLimits = { itemsMax: number; bytesMax: number };

export const emptySendBatch: SendBatch = { record: [], attempt: [] };

export function listUnsentHistory(storage: BrowserStorage): SendQueue {
  return {
    record: listUnsentKeys("record", storage),
    attempt: listUnsentKeys("attempt", storage),
  };
}

export function listAllHistory(
  storage: BrowserStorage,
  progress: FullSendProgress | null,
): SendQueue {
  function listRest(keys: readonly string[], sentThrough: string | undefined) {
    return keys
      .filter((key) => sentThrough === undefined || key > sentThrough)
      .sort((left, right) => (left < right ? -1 : 1));
  }
  return {
    record: listRest(listPlayRecordIds(storage), progress?.record),
    attempt: listRest(listPlayAttemptStartKeys(storage), progress?.attempt),
  };
}

export function hasSendItems(items: SendQueue | SendBatch): boolean {
  return items.record.length > 0 || items.attempt.length > 0;
}

function measureJsonBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function readHistory(
  kind: PlayHistoryKind,
  keys: readonly string[],
  storage: BrowserStorage,
): ReadonlyMap<string, unknown> {
  return kind === "record"
    ? readPlayRecordsById(keys, storage)
    : readPlayAttemptsByStartKey(keys, storage);
}

function takeItems(
  kind: PlayHistoryKind,
  keys: readonly string[],
  { itemsMax, bytesMax }: SendLimits,
  storage: BrowserStorage,
): { items: SendItem[]; rest: readonly string[]; bytes: number } {
  const candidates = keys.slice(0, itemsMax);
  // ほかのタブが本体を変えてから印を変えるので、本体を先に読むと、変わる前の本体を送って新しい印を消してしまう。
  const marksByKey = new Map<string, UnsentMark[]>();
  for (const mark of listUnsentMarks(kind, storage)) {
    marksByKey.set(mark.key, [...(marksByKey.get(mark.key) ?? []), mark]);
  }
  const values = readHistory(kind, candidates, storage);
  const items: SendItem[] = [];
  let bytes = 0;
  for (const [index, key] of candidates.entries()) {
    const marks = marksByKey.get(key) ?? [];
    const value = values.get(key);
    if (value === undefined) {
      settleUnsentMarks(marks, "sent", storage);
      continue;
    }
    const itemBytes = measureJsonBytes(value) + 1;
    if (itemBytes > SYNC_ITEM_MAX_BYTES) {
      settleUnsentMarks(marks, "rejected", storage);
      continue;
    }
    if (bytes + itemBytes > bytesMax) {
      return { items, rest: keys.slice(index), bytes };
    }
    bytes += itemBytes;
    items.push({ kind, key, marks, value });
  }
  return { items, rest: keys.slice(candidates.length), bytes };
}

export function takeSendBatch(
  queue: SendQueue,
  { itemsMax, bytesMax }: SendLimits,
  storage: BrowserStorage,
): { batch: SendBatch; rest: SendQueue } {
  const records = takeItems(
    "record",
    queue.record,
    { itemsMax, bytesMax },
    storage,
  );
  const attempts = takeItems(
    "attempt",
    queue.attempt,
    { itemsMax, bytesMax: bytesMax - records.bytes },
    storage,
  );
  return {
    batch: { record: records.items, attempt: attempts.items },
    rest: { record: records.rest, attempt: attempts.rest },
  };
}

export function settleSendBatch(
  batch: SendBatch,
  rejections: readonly SyncRejection[],
  storage: BrowserStorage,
): void {
  for (const items of [batch.record, batch.attempt]) {
    for (const [index, { kind, marks }] of items.entries()) {
      const isRejected = rejections.some(
        (rejection) => rejection.kind === kind && rejection.index === index,
      );
      settleUnsentMarks(marks, isRejected ? "rejected" : "sent", storage);
    }
  }
}

export function advanceFullSendProgress(
  progress: FullSendProgress | null,
  batch: SendBatch,
): FullSendProgress {
  return {
    record: batch.record.at(-1)?.key ?? progress?.record ?? "",
    attempt: batch.attempt.at(-1)?.key ?? progress?.attempt ?? "",
  };
}
