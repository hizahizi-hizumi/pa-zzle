import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { ShikakuSession } from "@/games/shikaku/session/session";

export function createShikakuPlayAttemptProgress(
  session: ShikakuSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
    restartCount: session.restartCount,
    undoCount: session.undoCount,
  } satisfies PlayAttemptProgress;
}
