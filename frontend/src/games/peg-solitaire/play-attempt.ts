import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { PegSolitaireSession } from "@/games/peg-solitaire/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createPegSolitairePlayAttemptProgress(
  session: PegSolitaireSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    retractedJumpCount: session.retractedJumpCount,
  } satisfies PlayAttemptProgress;
}
