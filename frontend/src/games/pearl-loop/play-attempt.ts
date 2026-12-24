import type { PlayAttemptProgress } from "@/features/records/play-attempt";
import type { PearlLoopSession } from "@/games/pearl-loop/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createPearlLoopPlayAttemptProgress(
  session: PearlLoopSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
  } satisfies PlayAttemptProgress;
}
