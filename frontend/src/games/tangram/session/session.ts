import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertTangramProblem,
  type TangramProblem,
} from "@/games/tangram/problem/problem";
import {
  createInitialTangramState,
  isInitialTangramState,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import { isTangramSolved } from "@/games/tangram/puzzle/rules";
import {
  performTangramAction,
  type TangramAction,
} from "@/games/tangram/puzzle/transitions";

/**
 * - `placeCount`: ピースを影に置いた回数。影の中で動かした回数も含む。
 * - `returnCount`: 置いたピースを1枚ずつ手元へ戻した回数。盤面を戻すで戻ったピースは含まない。
 */
export type TangramSession = GameSession<TangramProblem, TangramState> & {
  placeCount: number;
  returnCount: number;
  restartCount: number;
};

export type TangramSessionResult = Pick<
  TangramSession,
  "placeCount" | "returnCount" | "restartCount"
> & { elapsedMs: number };

export function createTangramSession(
  problem: TangramProblem,
  startedAt: number,
): TangramSession {
  assertTangramProblem(problem);
  return {
    status: "playing",
    problem,
    puzzleState: createInitialTangramState(problem),
    startedAt,
    clearedAt: null,
    placeCount: 0,
    returnCount: 0,
    restartCount: 0,
  };
}

export function performTangramSessionAction(
  session: TangramSession,
  action: TangramAction,
  operatedAt: number,
): TangramSession {
  if (session.status !== "playing") {
    return session;
  }
  const puzzleState = performTangramAction(
    session.problem,
    session.puzzleState,
    action,
  );
  if (puzzleState === session.puzzleState) {
    return session;
  }

  const wasPlaced = session.puzzleState[action.pieceIndex]!.position !== null;
  const placed = puzzleState[action.pieceIndex]!.position !== null;
  const next = {
    ...session,
    puzzleState,
    placeCount: session.placeCount + (placed ? 1 : 0),
    returnCount: session.returnCount + (wasPlaced && !placed ? 1 : 0),
  };
  return isTangramSolved(session.problem, puzzleState)
    ? { ...next, status: "cleared", clearedAt: operatedAt }
    : next;
}

export function canRestartTangramSession({
  status,
  problem,
  puzzleState,
}: TangramSession): boolean {
  return status === "playing" && !isInitialTangramState(problem, puzzleState);
}

export function restartTangramSession(session: TangramSession): TangramSession {
  return canRestartTangramSession(session)
    ? {
        ...session,
        puzzleState: createInitialTangramState(session.problem),
        restartCount: session.restartCount + 1,
      }
    : session;
}

export function getTangramSessionResult(
  session: TangramSession,
): TangramSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        placeCount: session.placeCount,
        returnCount: session.returnCount,
        restartCount: session.restartCount,
      };
}
