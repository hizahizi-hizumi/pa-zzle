import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { SlidePuzzleSession } from "@/games/slide-puzzle/session/session";

export function createSlidePuzzlePlayAttemptProgress(
  session: SlidePuzzleSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
    slideCount: session.slideCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
