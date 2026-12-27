import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { SkyscrapersSession } from "@/games/skyscrapers/session/session";

export function createSkyscrapersPlayAttemptProgress(
  session: SkyscrapersSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    retractionCount: session.retractionCount,
    restartCount: session.restartCount,
    undoCount: session.undoCount,
  } satisfies PlayAttemptProgress;
}
