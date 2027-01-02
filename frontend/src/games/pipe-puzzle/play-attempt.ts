import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { PipePuzzleSession } from "@/games/pipe-puzzle/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createPipePuzzlePlayAttemptProgress(
  session: PipePuzzleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    turnCount: session.turnCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
