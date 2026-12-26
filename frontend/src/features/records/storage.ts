import { isPlayRecord, type PlayRecord } from "@/features/records/play-record";
import { announcePlayRecordSaveFailed } from "@/features/records/play-record-save-failed";
import { markUnsent } from "@/features/records/sync/unsent-marks";
import {
  getDefaultStorage,
  listStoredItems,
  listStoredKeys,
  type BrowserStorage as PlayRecordStorage,
  parseStoredJson,
} from "@/lib/browser-storage";

// ほかのタブが localStorage へ書いた値は遅れて見えるので、全記録を1つの値にして読んで書き戻すと、
// 近い時刻にほかのタブが保存した記録を消してしまう。記録ごとに別のキーへ書く。
const PLAY_RECORD_KEY_PREFIX = "pa-zzle.play-records.v1:";

// 記録ごとのキーに分ける前の、全記録を並べた値。読むだけにし、書き換えない。
const LISTED_PLAY_RECORDS_KEY = "pa-zzle.play-records.v1";

function readListedPlayRecords(storage: PlayRecordStorage): PlayRecord[] {
  const stored = storage.getItem(LISTED_PLAY_RECORDS_KEY);
  const parsed = stored === null ? [] : parseStoredJson(stored);
  return Array.isArray(parsed) ? parsed.filter(isPlayRecord) : [];
}

export function readPlayRecords(
  storage: PlayRecordStorage | null = getDefaultStorage(),
): PlayRecord[] {
  if (!storage) {
    return [];
  }

  try {
    return [
      ...readListedPlayRecords(storage),
      ...listStoredItems(storage, PLAY_RECORD_KEY_PREFIX)
        .map(({ value }) => parseStoredJson(value))
        .filter(isPlayRecord),
    ].sort((left, right) => left.completedAt - right.completedAt);
  } catch {
    return [];
  }
}

export function appendPlayRecord(
  record: PlayRecord,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): "saved" | "duplicate" | "failed" {
  if (!storage) {
    return "failed";
  }

  const key = `${PLAY_RECORD_KEY_PREFIX}${record.id}`;
  try {
    const stored = storage.getItem(key);
    if (stored !== null) {
      return isPlayRecord(parseStoredJson(stored)) ? "duplicate" : "failed";
    }
    if (readListedPlayRecords(storage).some(({ id }) => id === record.id)) {
      return "duplicate";
    }
    storage.setItem(key, JSON.stringify(record));
    markUnsent("record", record.id, storage);
    return "saved";
  } catch (error) {
    announcePlayRecordSaveFailed(error);
    return "failed";
  }
}

export function findPlayRecord(
  recordId: string,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): PlayRecord | null {
  return (
    readPlayRecords(storage).find((record) => record.id === recordId) ?? null
  );
}

export function listPlayRecordIds(storage: PlayRecordStorage): string[] {
  return [
    ...new Set([
      ...readListedPlayRecords(storage).map(({ id }) => id),
      ...listStoredKeys(storage, PLAY_RECORD_KEY_PREFIX).map((key) =>
        key.slice(PLAY_RECORD_KEY_PREFIX.length),
      ),
    ]),
  ];
}

export function readPlayRecordsById(
  ids: readonly string[],
  storage: PlayRecordStorage,
): ReadonlyMap<string, PlayRecord> {
  const found = new Map<string, PlayRecord>();
  for (const id of ids) {
    const stored = storage.getItem(`${PLAY_RECORD_KEY_PREFIX}${id}`);
    const record = stored === null ? null : parseStoredJson(stored);
    if (isPlayRecord(record)) {
      found.set(id, record);
    }
  }
  if (found.size < ids.length) {
    const missing = new Set(ids.filter((id) => !found.has(id)));
    for (const record of readListedPlayRecords(storage)) {
      if (missing.has(record.id)) {
        found.set(record.id, record);
      }
    }
  }
  return found;
}

export function selectMissingPlayRecords(
  candidates: readonly PlayRecord[],
  storage: PlayRecordStorage,
): PlayRecord[] {
  const separate = candidates.filter(
    ({ id }) => storage.getItem(`${PLAY_RECORD_KEY_PREFIX}${id}`) === null,
  );
  if (separate.length === 0) {
    return [];
  }
  const listedIds = new Set(readListedPlayRecords(storage).map(({ id }) => id));
  return separate.filter(({ id }) => !listedIds.has(id));
}

/** 保存できなければ例外を投げる。`selectMissingPlayRecords` で選んだ記録を渡す。 */
export function importPlayRecord(
  record: PlayRecord,
  storage: PlayRecordStorage,
): void {
  storage.setItem(
    `${PLAY_RECORD_KEY_PREFIX}${record.id}`,
    JSON.stringify(record),
  );
}
