import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { NanpureSession } from "@/games/nanpure/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createNanpurePlayAttemptProgress(
  session: NanpureSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    mistakeCount: session.mistakeCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
