import { isPlayAttempt } from "@/features/records/play-attempt";
import { isPlayRecord } from "@/features/records/play-record";
import {
  isSyncCursor,
  SYNC_PATH,
  type SyncRequest,
  type SyncResponse,
} from "@/features/records/sync/sync-contract";
import { isNonEmptyString, isRecordObject } from "@/lib/type-guards";

const REQUEST_TIMEOUT_MS = 60_000;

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
  { keepalive = false }: { keepalive?: boolean } = {},
): Promise<SyncReply> {
  try {
    const response = await fetch(SYNC_PATH, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Cloudflare Access は、これがあるとログイン切れを転送ではなく 401 で返す。
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify(request),
      redirect: "manual",
      keepalive,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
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
