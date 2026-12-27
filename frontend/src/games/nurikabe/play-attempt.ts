import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import {
  getNurikabeSessionSeaErasureCount,
  type NurikabeSession,
} from "@/games/nurikabe/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createNurikabePlayAttemptProgress(
  session: NurikabeSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    strokeCount: session.strokeCount,
  } satisfies PlayAttemptProgress;
}
