import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { LoopPuzzleSession } from "@/games/loop-puzzle/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createLoopPuzzlePlayAttemptProgress(
  session: LoopPuzzleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
