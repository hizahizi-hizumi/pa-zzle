import {
  assertMatchstickProblem,
  type MatchstickProblem,
} from "@/games/matchstick/problem/problem";
import {
  hasSameMatchsticks,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { isMatchstickSolved } from "@/games/matchstick/puzzle/equation";
import {
  countRemainingMatchstickMoves,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** `puzzleState` は、今の棒の並び。持ち上げている棒は、置くまで元の場所にあるものとして持つ。 */
export type MatchstickSession = GameSession<
  MatchstickProblem,
  MatchstickBoard
> & {
  /** 決められた本数を動かし終えたのに、クリアにならなかった置き方の回数。盤面を戻しても引き継ぐ。 */
  missedPlacementCount: number;
};

export type MatchstickSessionResult = {
  elapsedMs: number;
  missedPlacementCount: number;
};

export function createMatchstickSession(
  problem: MatchstickProblem,
  startedAt: number,
): MatchstickSession {
  assertMatchstickProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: problem.startBoard,
    startedAt,
    clearedAt: null,
    missedPlacementCount: 0,
  };
}

export function moveMatchstickInSession(
  session: MatchstickSession,
  stick: MatchstickPlace,
  destination: MatchstickPlace,
  placedAt: number,
): MatchstickSession {
  if (session.status !== "playing") {
    return session;
  }
  const { problem } = session;
  const board = moveMatchstick(
    problem,
    session.puzzleState,
    stick,
    destination,
  );
  if (board === session.puzzleState) {
    return session;
  }
  if (isMatchstickSolved(board)) {
    return {
      ...session,
      status: "cleared",
      puzzleState: board,
      clearedAt: placedAt,
    };
  }
  const missed = countRemainingMatchstickMoves(problem, board) === 0;
  return {
    ...session,
    puzzleState: board,
    missedPlacementCount: session.missedPlacementCount + (missed ? 1 : 0),
  };
}

export function canRestartMatchstickSession({
  status,
  problem,
  puzzleState,
}: MatchstickSession): boolean {
  return (
    status === "playing" && !hasSameMatchsticks(puzzleState, problem.startBoard)
  );
}

export function restartMatchstickSession(
  session: MatchstickSession,
): MatchstickSession {
  return canRestartMatchstickSession(session)
    ? { ...session, puzzleState: session.problem.startBoard }
    : session;
}

export function getMatchstickSessionResult(
  session: MatchstickSession,
): MatchstickSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : { elapsedMs, missedPlacementCount: session.missedPlacementCount };
}
