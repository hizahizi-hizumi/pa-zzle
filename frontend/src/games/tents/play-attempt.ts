import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import {
  getTentsSessionRemovedTentCount,
  type TentsSession,
} from "@/games/tents/session/session";

export function createTentsPlayAttemptProgress(
  session: TentsSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    removedTentCount: getTentsSessionRemovedTentCount(session),
    alreadyPitchedRemovedTentCount: session.alreadyPitchedRemovedTentCount,
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
