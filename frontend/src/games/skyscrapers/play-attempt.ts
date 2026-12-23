import type { PlayAttemptProgress } from "@/features/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import {
  countSkyscrapersSessionRetractions,
  type SkyscrapersSession,
} from "@/games/skyscrapers/session/session";

export function createSkyscrapersPlayAttemptProgress(
  session: SkyscrapersSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    retractionCount: countSkyscrapersSessionRetractions(session),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
  } satisfies PlayAttemptProgress;
}
