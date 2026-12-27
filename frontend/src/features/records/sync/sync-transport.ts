import { isPlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import { isPlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  isSyncCursor,
  SYNC_PATH,
  type SyncRequest,
  type SyncResponse,
} from "@pa-zzle/shared/records/sync-contract";
import { isNonEmptyString, isRecordObject } from "@pa-zzle/shared/type-guards";
import { postToApi } from "@/lib/api-request";

export type SyncFailure =
  | "login-required"
  | "owner-mismatch"
  | "too-large"
  /** この版の送り方を、サーバーが受け付けない。 */
  | "incompatible"
  /** 時間を置けば届くかもしれない。 */
  | "unreachable";

export type SyncReply =
  | { kind: "received"; response: SyncResponse }
  | { kind: SyncFailure };

export type PostSync = (request: SyncRequest) => Promise<SyncReply>;

function readSyncResponse(body: unknown): SyncResponse | null {
  if (!isRecordObject(body) || !isRecordObject(body.changes)) {
    return null;
  }
  const { userId, epoch, rejected, changes } = body;
  if (
    !isNonEmptyString(userId) ||
    typeof epoch !== "string" ||
    !Array.isArray(rejected) ||
    !Array.isArray(changes.records) ||
    !Array.isArray(changes.attempts) ||
    !isSyncCursor(changes.cursor) ||
    typeof changes.hasMore !== "boolean"
  ) {
    return null;
  }
  return {
    userId,
    epoch,
    rejected,
    changes: {
      records: changes.records.filter(isPlayRecord),
      attempts: changes.attempts.filter(isPlayAttempt),
      cursor: changes.cursor,
      hasMore: changes.hasMore,
    },
  };
}

function findFailure(response: Response): SyncFailure | null {
  // API は転送を返さないので、入口のログインへ転送されている。
  if (response.type === "opaqueredirect") {
    return "login-required";
  }
  switch (response.status) {
    case 400:
      return "incompatible";
    case 401:
      return "login-required";
    case 409:
      return "owner-mismatch";
    case 413:
      return "too-large";
    default:
      return response.ok ? null : "unreachable";
  }
}

export async function postSync(
  request: SyncRequest,
  options: { keepalive?: boolean; cancelSignal?: AbortSignal } = {},
): Promise<SyncReply> {
  try {
    const response = await postToApi(SYNC_PATH, request, options);
    const failure = findFailure(response);
    if (failure) {
      return { kind: failure };
    }
    const received = readSyncResponse(await response.json());
    return received
      ? { kind: "received", response: received }
      : { kind: "unreachable" };
  } catch {
    return { kind: "unreachable" };
  }
}
