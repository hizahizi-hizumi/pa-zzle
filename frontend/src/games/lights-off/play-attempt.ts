import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { LightsOffSession } from "@/games/lights-off/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createLightsOffPlayAttemptProgress(
  session: LightsOffSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
  } satisfies PlayAttemptProgress;
}
