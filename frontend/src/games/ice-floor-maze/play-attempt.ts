import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { IceFloorMazeSession } from "@/games/ice-floor-maze/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createIceFloorMazePlayAttemptProgress(
  session: IceFloorMazeSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
