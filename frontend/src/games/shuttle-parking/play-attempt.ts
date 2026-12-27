import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { ShuttleParkingSession } from "@/games/shuttle-parking/session/session";

export function createShuttleParkingPlayAttemptProgress(
  session: ShuttleParkingSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    boardedCount: session.puzzleState.boardedCount,
    exitCount: session.exitCount,
    blockedExitCount: session.blockedExitCount,
    stuckCount: session.stuckCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
