import {
  getPlayAttemptUpdatedAt,
  isPlayAttempt,
  type PlayAttempt,
} from "@/features/records/play-attempt";
import {
  isPlayRecord,
  type PlayContext,
  type PlayRecord,
} from "@/features/records/play-record";
import type { ProblemIdentity } from "@/games/problem-id";
import { isNonNegativeInteger, isRecordObject } from "@/lib/type-guards";

export const SYNC_PATH = "/api/v1/sync";

export const SYNC_BODY_MAX_BYTES = 256 * 1024;
export const SYNC_ITEMS_MAX = 50;
export const SYNC_ITEM_MAX_BYTES = 16 * 1024;
export const SYNC_CHANGES_MAX = 200;

const EARLIEST_TIMESTAMP = Date.UTC(2025, 0, 1);
const CLOCK_SKEW_ALLOWANCE_MS = 24 * 60 * 60 * 1000;
// 問題の種を含むので、盤面を種に持つゲームでは300字ほどになる。
const RECORD_ID_MAX_LENGTH = 1000;
const LABEL_MAX_LENGTH = 100;
const ITEM_MAX_DEPTH = 32;

export type ApiErrorCode =
  | "invalid-request"
  | "unauthenticated"
  | "host-not-allowed"
  | "origin-not-allowed"
  | "not-found"
  | "method-not-allowed"
  | "owner-mismatch"
  | "payload-too-large"
  | "unsupported-media-type"
  | "internal-error";

export type SyncCursor = { records: number; attempts: number };

export type SyncRequest = {
  /** まだ持ち主の決まっていない端末は null にし、記録と試行を空にして送る。 */
  ownerUserId: string | null;
  records: readonly unknown[];
  attempts: readonly unknown[];
  cursor: SyncCursor;
};

export type SyncRejection = {
  kind: "record" | "attempt";
  /** 送った並びの中の位置。id が読めない項目も指せる。 */
  index: number;
  reason: "invalid" | "too-large";
};

export type SyncResponse = {
  userId: string;
  /** 前と変わったら、DB が過去の時点に戻されている。 */
  epoch: string;
  /** 預かれなかった項目。ここに無い項目は送り直さなくてよい。 */
  rejected: SyncRejection[];
  changes: {
    records: PlayRecord[];
    attempts: PlayAttempt[];
    cursor: SyncCursor;
    hasMore: boolean;
  };
};

export type SyncedPlayRecord = PlayRecord & {
  payload: { difficulty: string; problemIdentity: ProblemIdentity };
};

export type SyncItemCheck<Item> =
  | { item: Item }
  | { rejection: SyncRejection["reason"] };

export function isSyncCursor(value: unknown): value is SyncCursor {
  return (
    isRecordObject(value) &&
    isNonNegativeSafeInteger(value.records) &&
    isNonNegativeSafeInteger(value.attempts)
  );
}

export function isSyncRequest(value: unknown): value is SyncRequest {
  if (
    !isRecordObject(value) ||
    !Array.isArray(value.records) ||
    !Array.isArray(value.attempts) ||
    !isSyncCursor(value.cursor)
  ) {
    return false;
  }
  return value.ownerUserId === null
    ? value.records.length === 0 && value.attempts.length === 0
    : isPlainText(value.ownerUserId, LABEL_MAX_LENGTH);
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return isNonNegativeInteger(value) && Number.isSafeInteger(value);
}

function isPlainText(value: unknown, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.length <= maxLength &&
    /^[^\p{Cc}\p{Cs}]+$/u.test(value)
  );
}

export function isGameId(value: string): boolean {
  return /^[a-z0-9-]{1,40}$/.test(value);
}

function isPlausibleTimestamp(value: number, now: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= EARLIEST_TIMESTAMP &&
    value <= now + CLOCK_SKEW_ALLOWANCE_MS
  );
}

function isNestedWithin(value: unknown, maxDepth: number): boolean {
  if (typeof value !== "object" || value === null) {
    return true;
  }
  return (
    maxDepth > 0 &&
    Object.values(value).every((member) => isNestedWithin(member, maxDepth - 1))
  );
}

function hasSyncedPayload(record: PlayRecord): record is SyncedPlayRecord {
  return (
    isRecordObject(record.payload) &&
    isPlainText(record.payload.difficulty, LABEL_MAX_LENGTH) &&
    isRecordObject(record.payload.problemIdentity)
  );
}

function isSyncedPlayRecord(
  value: unknown,
  now: number,
): value is SyncedPlayRecord {
  return (
    isPlayRecord(value) &&
    isPlainText(value.id, RECORD_ID_MAX_LENGTH) &&
    isGameId(value.gameId) &&
    isPlausibleTimestamp(value.startedAt, now) &&
    isPlausibleTimestamp(value.completedAt, now) &&
    Number.isSafeInteger(value.payloadVersion) &&
    hasSyncedPayload(value)
  );
}

function isSyncedPlayAttempt(
  value: unknown,
  now: number,
): value is PlayAttempt {
  return (
    isPlayAttempt(value) &&
    isGameId(value.gameId) &&
    isPlainText(value.start.difficulty, LABEL_MAX_LENGTH) &&
    [
      value.startedAt,
      value.abandonment?.abandonedAt ?? value.startedAt,
      getPlayAttemptUpdatedAt(value),
    ].every((timestamp) => isPlausibleTimestamp(timestamp, now))
  );
}

function checkSyncItem<Item>(
  value: unknown,
  now: number,
  isItem: (value: unknown, now: number) => value is Item,
): SyncItemCheck<Item> {
  // 深い入れ子は、JSON への変換と DB の JSON の検査を例外にする。
  if (!isNestedWithin(value, ITEM_MAX_DEPTH)) {
    return { rejection: "invalid" };
  }
  const bytes = new TextEncoder().encode(JSON.stringify(value)).byteLength;
  if (bytes > SYNC_ITEM_MAX_BYTES) {
    return { rejection: "too-large" };
  }
  return isItem(value, now) ? { item: value } : { rejection: "invalid" };
}

export function checkSyncRecord(
  value: unknown,
  now: number,
): SyncItemCheck<SyncedPlayRecord> {
  return checkSyncItem(value, now, isSyncedPlayRecord);
}

export function checkSyncAttempt(
  value: unknown,
  now: number,
): SyncItemCheck<PlayAttempt> {
  return checkSyncItem(value, now, isSyncedPlayAttempt);
}

export function readSyncedPlayContext(context: unknown): PlayContext {
  const values = isRecordObject(context) ? context : {};
  function readLabel(value: unknown): string | null {
    return isPlainText(value, LABEL_MAX_LENGTH) ? value : null;
  }
  function readDuration(value: unknown): number | null {
    return isNonNegativeSafeInteger(value) ? value : null;
  }
  return {
    clientId: readLabel(values.clientId),
    appRevision: readLabel(values.appRevision),
    awayMs: readDuration(values.awayMs),
    howToPlayMs: readDuration(values.howToPlayMs),
  };
}
