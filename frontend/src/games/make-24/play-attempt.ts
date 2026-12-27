import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { Make24Session } from "@/games/make-24/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createMake24PlayAttemptProgress(
  session: Make24Session,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    missedTargetCount: session.missedTargetValues.length,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
