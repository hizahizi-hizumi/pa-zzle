import { isPlayRecord, type PlayRecord } from "@/features/records/play-record";
import {
  getDefaultStorage,
  listStoredItems,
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
    return "saved";
  } catch {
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
