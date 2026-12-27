import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { listHitofudePuzzleOpenCells } from "@/games/hitofude-puzzle/puzzle/board";
import type { HitofudePuzzleSession } from "@/games/hitofude-puzzle/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createHitofudePuzzlePlayAttemptProgress(
  session: HitofudePuzzleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    visitedCellCount: session.puzzleState.path.length,
    openCellCount: listHitofudePuzzleOpenCells(session.problem).length,
    backtrackCount: session.backtrackCount,
    retractedCellCount: session.retractedCellCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
