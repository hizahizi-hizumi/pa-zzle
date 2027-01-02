import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { MatchstickSession } from "@/games/matchstick/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createMatchstickPlayAttemptProgress(
  session: MatchstickSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    missedPlacementCount: session.missedPlacementCount,
  } satisfies PlayAttemptProgress;
}
