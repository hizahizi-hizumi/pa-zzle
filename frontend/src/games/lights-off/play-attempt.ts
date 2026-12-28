import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import {
  countLightsOffSessionMarkedCells,
  type LightsOffSession,
} from "@/games/lights-off/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createLightsOffPlayAttemptProgress(
  session: LightsOffSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    pressCount: session.pressCount,
    markedCellCount: countLightsOffSessionMarkedCells(session),
    removedMarkCount: session.removedMarkCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
