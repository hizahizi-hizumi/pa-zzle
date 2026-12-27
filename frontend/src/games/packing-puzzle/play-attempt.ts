import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { PackingPuzzleSession } from "@/games/packing-puzzle/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createPackingPuzzlePlayAttemptProgress(
  session: PackingPuzzleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    placeCount: session.placeCount,
    returnCount: session.returnCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
