import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { NumberPyramidSession } from "@/games/number-pyramid/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createNumberPyramidPlayAttemptProgress(
  session: NumberPyramidSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    correctionCount: session.corrections.count,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
