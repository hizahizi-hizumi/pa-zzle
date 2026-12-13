import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertSolitaireProblem,
  type SolitaireProblem,
} from "@/games/solitaire/problem/problem";
import {
  applySolitaireMove,
  type SolitaireMove,
} from "@/games/solitaire/puzzle/rules";
import {
  createSolitaireInitialState,
  isSameSolitaireState,
  isSolitaireCleared,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";

export type SolitaireSessionStep = {
  state: SolitaireState;
  move: SolitaireMove;
};

export type SolitaireSession = GameSession<SolitaireProblem, SolitaireState> & {
  history: readonly SolitaireSessionStep[];
  moveCount: number;
  undoCount: number;
  restartCount: number;
  retractedMoveCount: number;
};

export type SolitaireSessionResult = {
  elapsedMs: number;
  moveCount: number;
  undoCount: number;
  restartCount: number;
  retractedMoveCount: number;
};

function countRetractableMoves(steps: readonly SolitaireSessionStep[]): number {
  return steps.filter(({ move }) => move.kind === "transfer").length;
}

export function createSolitaireSession(
  problem: SolitaireProblem,
  startedAt: number,
): SolitaireSession {
  assertSolitaireProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createSolitaireInitialState(problem.columns, problem.stock),
    history: [],
    startedAt,
    clearedAt: null,
    moveCount: 0,
    undoCount: 0,
    restartCount: 0,
    retractedMoveCount: 0,
  };
}

export function applySolitaireSessionMove(
  session: SolitaireSession,
  move: SolitaireMove,
  movedAt: number,
): SolitaireSession {
  if (session.status !== "playing") {
    return session;
  }

  const puzzleState = applySolitaireMove(session.puzzleState, move);
  if (!puzzleState) {
    return session;
  }

  const cleared = isSolitaireCleared(puzzleState);
  return {
    ...session,
    status: cleared ? "cleared" : "playing",
    puzzleState,
    history: [...session.history, { state: session.puzzleState, move }],
    clearedAt: cleared ? movedAt : null,
    moveCount: session.moveCount + 1,
  };
}

export function undoSolitaireSession(
  session: SolitaireSession,
): SolitaireSession {
  if (!canUndoSolitaireSession(session)) {
    return session;
  }

  const lastStep = session.history.at(-1)!;
  return {
    ...session,
    puzzleState: lastStep.state,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
    retractedMoveCount:
      session.retractedMoveCount + countRetractableMoves([lastStep]),
  };
}

export function restartSolitaireSession(
  session: SolitaireSession,
): SolitaireSession {
  if (!canRestartSolitaireSession(session)) {
    return session;
  }

  return {
    ...session,
    puzzleState: createSolitaireInitialState(
      session.problem.columns,
      session.problem.stock,
    ),
    history: [],
    restartCount: session.restartCount + 1,
    retractedMoveCount:
      session.retractedMoveCount + countRetractableMoves(session.history),
  };
}

export function canUndoSolitaireSession(session: SolitaireSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function canRestartSolitaireSession(session: SolitaireSession): boolean {
  const { problem, puzzleState } = session;
  return (
    session.status === "playing" &&
    !isSameSolitaireState(
      puzzleState,
      createSolitaireInitialState(problem.columns, problem.stock),
    )
  );
}

export function getSolitaireSessionResult(
  session: SolitaireSession,
): SolitaireSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    retractedMoveCount: session.retractedMoveCount,
  };
}
