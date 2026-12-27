import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import {
  getMagicSquareSessionCorrectionCount,
  type MagicSquareSession,
} from "@/games/magic-square/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createMagicSquarePlayAttemptProgress(
  session: MagicSquareSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    correctionCount: getMagicSquareSessionCorrectionCount(session),
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
