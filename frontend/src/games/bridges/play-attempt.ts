import type { PlayAttemptProgress } from "@/features/records/play-attempt";
import type { BridgesSession } from "@/games/bridges/session/session";
import { getSessionElapsedMs } from "@/games/session";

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
