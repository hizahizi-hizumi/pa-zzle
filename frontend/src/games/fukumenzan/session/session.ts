import {
  assertFukumenzanProblem,
  type FukumenzanProblem,
} from "@/games/fukumenzan/problem/problem";
import { isFukumenzanSolved } from "@/games/fukumenzan/puzzle/rules";
import {
  createInitialFukumenzanState,
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  isInitialFukumenzanState,
} from "@/games/fukumenzan/puzzle/state";
import {
  placeFukumenzanDigit,
  returnFukumenzanDigit,
  toggleFukumenzanCandidate,
} from "@/games/fukumenzan/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type FukumenzanSession = GameSession<
  FukumenzanProblem,
  FukumenzanPuzzleState
> & {
  undoCount: number;
  restartCount: number;
  placeCount: number;
  returnCount: number;
  noteToggleCount: number;
  history: readonly FukumenzanPuzzleState[];
};

export type FukumenzanSessionResult = {
  elapsedMs: number;
  undoCount: number;
  restartCount: number;
  placeCount: number;
  returnCount: number;
  noteToggleCount: number;
};

export function createFukumenzanSession(
  problem: FukumenzanProblem,
  startedAt: number,
): FukumenzanSession {
  assertFukumenzanProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createInitialFukumenzanState(problem),
    startedAt,
    clearedAt: null,
    undoCount: 0,
    restartCount: 0,
    placeCount: 0,
    returnCount: 0,
    noteToggleCount: 0,
    history: [],
  };
}

function applyOperation(
  session: FukumenzanSession,
  puzzleState: FukumenzanPuzzleState,
  counted: Partial<
    Pick<FukumenzanSession, "placeCount" | "returnCount" | "noteToggleCount">
  >,
): FukumenzanSession {
  if (puzzleState === session.puzzleState) {
    return session;
  }
  return {
    ...session,
    ...counted,
    puzzleState,
    history: [...session.history, session.puzzleState],
  };
}

export function placeFukumenzanSessionDigit(
  session: FukumenzanSession,
  letter: number,
  digit: FukumenzanDigit,
  operatedAt: number,
): FukumenzanSession {
  if (session.status !== "playing") {
    return session;
  }

  const changed = applyOperation(
    session,
    placeFukumenzanDigit(session.puzzleState, letter, digit),
    { placeCount: session.placeCount + 1 },
  );
  return changed !== session &&
    isFukumenzanSolved(changed.problem, changed.puzzleState)
    ? { ...changed, status: "cleared", clearedAt: operatedAt }
    : changed;
}

export function returnFukumenzanSessionDigit(
  session: FukumenzanSession,
  letter: number,
): FukumenzanSession {
  if (session.status !== "playing") {
    return session;
  }

  return applyOperation(
    session,
    returnFukumenzanDigit(session.puzzleState, letter),
    { returnCount: session.returnCount + 1 },
  );
}

export function toggleFukumenzanSessionCandidate(
  session: FukumenzanSession,
  letter: number,
  digit: FukumenzanDigit,
): FukumenzanSession {
  if (session.status !== "playing") {
    return session;
  }

  return applyOperation(
    session,
    toggleFukumenzanCandidate(session.puzzleState, letter, digit),
    { noteToggleCount: session.noteToggleCount + 1 },
  );
}

export function undoFukumenzanSession(
  session: FukumenzanSession,
): FukumenzanSession {
  if (!canUndoFukumenzanSession(session)) {
    return session;
  }

  return {
    ...session,
    puzzleState: session.history.at(-1)!,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

export function canUndoFukumenzanSession(session: FukumenzanSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function restartFukumenzanSession(
  session: FukumenzanSession,
): FukumenzanSession {
  if (!canRestartFukumenzanSession(session)) {
    return session;
  }

  return {
    ...session,
    puzzleState: createInitialFukumenzanState(session.problem),
    history: [],
    restartCount: session.restartCount + 1,
  };
}

export function canRestartFukumenzanSession(
  session: FukumenzanSession,
): boolean {
  return (
    session.status === "playing" &&
    !isInitialFukumenzanState(session.puzzleState)
  );
}

export function getFukumenzanSessionResult(
  session: FukumenzanSession,
): FukumenzanSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    placeCount: session.placeCount,
    returnCount: session.returnCount,
    noteToggleCount: session.noteToggleCount,
  };
}
