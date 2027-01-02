import {
  assertPipePuzzleProblem,
  type PipePuzzleProblem,
} from "@/games/pipe-puzzle/problem/problem";
import {
  createUnlockedPipePuzzleState,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import {
  togglePipePuzzleLock,
  turnPipePuzzlePipe,
} from "@/games/pipe-puzzle/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type PipePuzzleSession = GameSession<
  PipePuzzleProblem,
  PipePuzzleBoardState
> & {
  /** 盤面を戻す前に回した分も含む。固定していて回らなかった分は含まない。 */
  turnCount: number;
  restartCount: number;
};

export type PipePuzzleSessionResult = {
  elapsedMs: number;
  turnCount: number;
  restartCount: number;
};

export function createPipePuzzleSession(
  problem: PipePuzzleProblem,
  startedAt: number,
): PipePuzzleSession {
  assertPipePuzzleProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createUnlockedPipePuzzleState(problem.initialTurns),
    startedAt,
    clearedAt: null,
    turnCount: 0,
    restartCount: 0,
  };
}

export function turnPipePuzzleSessionPipe(
  session: PipePuzzleSession,
  cellIndex: number,
  turnedAt: number,
): PipePuzzleSession {
  if (session.status !== "playing") {
    return session;
  }

  const { board } = session.problem;
  const puzzleState = turnPipePuzzlePipe(board, session.puzzleState, cellIndex);
  if (puzzleState === session.puzzleState) {
    return session;
  }

  const turned: PipePuzzleSession = {
    ...session,
    puzzleState,
    turnCount: session.turnCount + 1,
  };
  return isPipePuzzleSolved(board, puzzleState.turns)
    ? { ...turned, status: "cleared", clearedAt: turnedAt }
    : turned;
}

export function togglePipePuzzleSessionLock(
  session: PipePuzzleSession,
  cellIndex: number,
): PipePuzzleSession {
  if (session.status !== "playing") {
    return session;
  }

  const puzzleState = togglePipePuzzleLock(
    session.problem.board,
    session.puzzleState,
    cellIndex,
  );
  return puzzleState === session.puzzleState
    ? session
    : { ...session, puzzleState };
}

export function canRestartPipePuzzleSession({
  status,
  problem,
  puzzleState,
}: PipePuzzleSession): boolean {
  return (
    status === "playing" &&
    (puzzleState.locks.includes(true) ||
      puzzleState.turns.some(
        (turn, cellIndex) => turn !== problem.initialTurns[cellIndex],
      ))
  );
}

export function restartPipePuzzleSession(
  session: PipePuzzleSession,
): PipePuzzleSession {
  return canRestartPipePuzzleSession(session)
    ? {
        ...session,
        puzzleState: createUnlockedPipePuzzleState(
          session.problem.initialTurns,
        ),
        restartCount: session.restartCount + 1,
      }
    : session;
}

export function getPipePuzzleSessionResult(
  session: PipePuzzleSession,
): PipePuzzleSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        turnCount: session.turnCount,
        restartCount: session.restartCount,
      };
}
