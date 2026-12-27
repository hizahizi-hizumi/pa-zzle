import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import {
  getLightUpSessionRemovedBulbCount,
  type LightUpSession,
} from "@/games/light-up/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createLightUpPlayAttemptProgress(
  session: LightUpSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    removedBulbCount: getLightUpSessionRemovedBulbCount(session),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
