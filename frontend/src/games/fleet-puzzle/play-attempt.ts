import type { PlayAttemptProgress } from "@/features/records/play-attempt";
import type { FleetPuzzleSession } from "@/games/fleet-puzzle/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createFleetPuzzlePlayAttemptProgress(
  session: FleetPuzzleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
