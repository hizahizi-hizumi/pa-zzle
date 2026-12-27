import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { SolitaireSession } from "@/games/solitaire/session/session";

export function createSolitairePlayAttemptProgress(
  session: SolitaireSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    retractedMoveCount: session.retractedMoveCount,
  } satisfies PlayAttemptProgress;
}
