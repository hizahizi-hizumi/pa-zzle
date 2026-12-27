import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { BridgesSession } from "@/games/bridges/session/session";
import { getSessionElapsedMs } from "@/games/session";

/** 正解と照合しない本数なので、誤った橋も途中の作業量に含む。 */
export function createBridgesPlayAttemptProgress(
  session: BridgesSession,
  abandonedAt: number,
) {
  const { problem, puzzleState } = session;
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    placedBridgeCount: puzzleState.bridges.reduce<number>(
      (total, count) => total + count,
      0,
    ),
    requiredBridgeCount:
      problem.islands.reduce((total, { clue }) => total + clue, 0) / 2,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    inputCount: session.inputCount,
    blockedCount: session.blockedCount,
  } satisfies PlayAttemptProgress;
}
