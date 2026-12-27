import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { findLineConnectRoute } from "@/games/line-connect/puzzle/state";
import type { LineConnectSession } from "@/games/line-connect/session/session";
import { getSessionElapsedMs } from "@/games/session";

export function createLineConnectPlayAttemptProgress(
  session: LineConnectSession,
  abandonedAt: number,
) {
  const { board } = session.problem;
  const { lines } = session.puzzleState;
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    connectedLineCount: lines.filter(
      (_, line) => findLineConnectRoute(board, lines, line) !== null,
    ).length,
    lineCount: lines.length,
    rerouteCount: session.rerouteCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    inputCount: session.inputCount,
  } satisfies PlayAttemptProgress;
}
