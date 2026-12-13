import type { PlayAttemptProgress } from "@/features/records/play-attempt";
import type { ParkingJamSession } from "@/games/parking-jam/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createParkingJamPlayAttemptProgress(
  session: ParkingJamSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveAttemptCount: session.moveAttemptCount,
    successfulMoveCount: session.successfulMoveCount,
    failedMoveCount: session.failedMoveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
