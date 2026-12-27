import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { FukumenzanSession } from "@/games/fukumenzan/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createFukumenzanPlayAttemptProgress(
  session: FukumenzanSession,
  abandonedAt: number,
) {
  const { placedDigits } = session.puzzleState;
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    placedLetterCount: placedDigits.filter((digit) => digit !== null).length,
    letterCount: placedDigits.length,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    placeCount: session.placeCount,
    returnCount: session.returnCount,
    noteToggleCount: session.noteToggleCount,
  } satisfies PlayAttemptProgress;
}
