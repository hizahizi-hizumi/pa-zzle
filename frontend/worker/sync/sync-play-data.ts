import {
  checkSyncAttempt,
  checkSyncRecord,
  isSyncRequest,
  SYNC_BODY_MAX_BYTES,
  SYNC_CHANGES_MAX,
  SYNC_ITEMS_MAX,
  type SyncCursor,
  type SyncItemCheck,
  type SyncRejection,
  type SyncRequest,
  type SyncResponse,
} from "@/features/records/sync/sync-contract";
import { ApiError } from "../api-response";
import { isMergedInto, resolveUserId, touchUser } from "../auth/user-store";
import { readJsonBody } from "../request-guards";
import type { WorkerEnv } from "../worker-env";
import {
  insertPlayRecord,
  type PlayAttemptRow,
  type PlayRecordRow,
  putNewerPlayAttempt,
  selectPlayAttemptsAfter,
  selectPlayRecordsAfter,
  toPlayAttempt,
  toPlayRecord,
} from "./play-data-store";

async function readSyncRequest(request: Request): Promise<SyncRequest> {
  const body = await readJsonBody(request, SYNC_BODY_MAX_BYTES);
  if (!isSyncRequest(body)) {
    throw new ApiError(400, "invalid-request");
  }
  if (
    body.records.length > SYNC_ITEMS_MAX ||
    body.attempts.length > SYNC_ITEMS_MAX
  ) {
    throw new ApiError(413, "payload-too-large");
  }
  return body;
}

async function resolveCursor(
  db: D1Database,
  { ownerUserId, cursor }: SyncRequest,
  userId: string,
): Promise<SyncCursor> {
  if (ownerUserId === null || ownerUserId === userId) {
    return cursor;
  }
  if (await isMergedInto(db, ownerUserId, userId)) {
    // 前の利用者の分として進めた目印は、今の利用者の記録を飛ばすことがある。
    return { records: 0, attempts: 0 };
  }
  throw new ApiError(409, "owner-mismatch");
}

function separateRejections<Item>(
  kind: SyncRejection["kind"],
  checks: readonly SyncItemCheck<Item>[],
): { items: Item[]; rejected: SyncRejection[] } {
  const items: Item[] = [];
  const rejected: SyncRejection[] = [];
  for (const [index, check] of checks.entries()) {
    if ("item" in check) {
      items.push(check.item);
    } else {
      rejected.push({ kind, index, reason: check.rejection });
    }
  }
  return { items, rejected };
}

function takePage<Row extends { seq: number }>(
  result: D1Result<unknown> | undefined,
  cursor: number,
): { rows: Row[]; cursor: number; hasMore: boolean } {
  const found = (result?.results ?? []) as Row[];
  const rows = found.slice(0, SYNC_CHANGES_MAX);
  return {
    rows,
    cursor: rows.at(-1)?.seq ?? cursor,
    hasMore: found.length > rows.length,
  };
}

export async function syncPlayData(
  request: Request,
  env: WorkerEnv,
  accessSubject: string,
  now: number,
): Promise<SyncResponse> {
  const syncRequest = await readSyncRequest(request);
  const userId = await resolveUserId(env.DB, accessSubject, now);
  const cursor = await resolveCursor(env.DB, syncRequest, userId);

  const sentRecords = separateRejections(
    "record",
    syncRequest.records.map((record) => checkSyncRecord(record, now)),
  );
  const sentAttempts = separateRejections(
    "attempt",
    syncRequest.attempts.map((attempt) => checkSyncAttempt(attempt, now)),
  );
  // 続きがあるかを知るため、返す数より1件多く読む。
  const selectLimit = SYNC_CHANGES_MAX + 1;
  const results = await env.DB.batch([
    touchUser(env.DB, userId, now),
    ...sentRecords.items.map((record) =>
      insertPlayRecord(env.DB, userId, record, now),
    ),
    ...sentAttempts.items.map((attempt) =>
      putNewerPlayAttempt(env.DB, userId, attempt, now),
    ),
    selectPlayRecordsAfter(env.DB, userId, cursor.records, selectLimit),
    selectPlayAttemptsAfter(env.DB, userId, cursor.attempts, selectLimit),
  ]);
  const [recordsResult, attemptsResult] = results.slice(-2);
  const recordPage = takePage<PlayRecordRow>(recordsResult, cursor.records);
  const attemptPage = takePage<PlayAttemptRow>(attemptsResult, cursor.attempts);

  return {
    userId,
    epoch: env.SYNC_EPOCH,
    rejected: [...sentRecords.rejected, ...sentAttempts.rejected],
    changes: {
      records: recordPage.rows.map(toPlayRecord),
      attempts: attemptPage.rows.map(toPlayAttempt),
      cursor: { records: recordPage.cursor, attempts: attemptPage.cursor },
      hasMore: recordPage.hasMore || attemptPage.hasMore,
    },
  };
}
