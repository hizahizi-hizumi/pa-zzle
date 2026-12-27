import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import {
  getNumberSnakeSessionCorrectionCount,
  type NumberSnakeSession,
} from "@/games/number-snake/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createNumberSnakePlayAttemptProgress(
  session: NumberSnakeSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    correctionCount: getNumberSnakeSessionCorrectionCount(session),
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
