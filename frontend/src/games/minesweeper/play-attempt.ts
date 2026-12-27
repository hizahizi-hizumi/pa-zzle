import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { MinesweeperSession } from "@/games/minesweeper/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createMinesweeperPlayAttemptProgress(
  session: MinesweeperSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    mistakeCount: session.mistakeCount,
  } satisfies PlayAttemptProgress;
}
