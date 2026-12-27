import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import {
  type FleetPuzzleSession,
  getFleetPuzzleSessionRetractedShipCount,
} from "@/games/fleet-puzzle/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createFleetPuzzlePlayAttemptProgress(
  session: FleetPuzzleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    retractedShipCount: getFleetPuzzleSessionRetractedShipCount(session),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
