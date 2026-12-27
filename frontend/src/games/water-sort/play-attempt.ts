import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { WaterSortSession } from "@/games/water-sort/session/session";

export function createWaterSortPlayAttemptProgress(
  session: WaterSortSession,
  abandonedAt: number,
) {
  // クリアの評価にだけ必要な値は途中の記録には持たせない。
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
