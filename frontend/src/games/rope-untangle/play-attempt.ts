import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { RopeUntangleSession } from "@/games/rope-untangle/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createRopeUntanglePlayAttemptProgress(
  session: RopeUntangleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
