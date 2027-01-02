import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { TangramSession } from "@/games/tangram/session/session";

export function createTangramPlayAttemptProgress(
  session: TangramSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    placeCount: session.placeCount,
    returnCount: session.returnCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
