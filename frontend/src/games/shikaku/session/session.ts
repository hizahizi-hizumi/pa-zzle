import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertShikakuProblem,
  type ShikakuProblem,
} from "@/games/shikaku/problem/problem";
import {
  areSameShikakuRectangles,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import {
  drawShikakuRectangle,
  removeShikakuRectangleAt,
} from "@/games/shikaku/puzzle/transitions";

export type ShikakuSession = GameSession<
  ShikakuProblem,
  readonly ShikakuRectangle[]
> & {
  history: readonly (readonly ShikakuRectangle[])[];
  /** 今の盤面に残っているかを問わず、このプレイで引いた決まりに合う四角。同じ四角は1つにまとめる。 */
  fittedRectangles: readonly ShikakuRectangle[];
  moveCount: number;
  restartCount: number;
  undoCount: number;
};

/** `misplacedRectangleCount` は、決まりに合っていたのに、クリアした盤面に残らなかった四角の数。 */
export type ShikakuSessionResult = {
  elapsedMs: number;
  misplacedRectangleCount: number;
  moveCount: number;
  restartCount: number;
  undoCount: number;
};

export type ShikakuRectangleView = {
  rectangle: ShikakuRectangle;
  fitting: boolean;
};

export function createShikakuSession(
  problem: ShikakuProblem,
  startedAt: number,
): ShikakuSession {
  assertShikakuProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: [],
    startedAt,
    clearedAt: null,
    history: [],
    fittedRectangles: [],
    moveCount: 0,
    restartCount: 0,
    undoCount: 0,
  };
}

function includesRectangle(
  rectangles: readonly ShikakuRectangle[],
  target: ShikakuRectangle,
): boolean {
  return rectangles.some((rectangle) =>
    areSameShikakuRectangles(rectangle, target),
  );
}

function moveSession(
  session: ShikakuSession,
  rectangles: readonly ShikakuRectangle[],
): ShikakuSession {
  return {
    ...session,
    puzzleState: rectangles,
    history: [...session.history, session.puzzleState],
    moveCount: session.moveCount + 1,
  };
}

export function drawShikakuSessionRectangle(
  session: ShikakuSession,
  drawn: ShikakuRectangle,
  operatedAt: number,
): ShikakuSession {
  if (session.status !== "playing") {
    return session;
  }

  const { board } = session.problem;
  const rectangles = drawShikakuRectangle(board, session.puzzleState, drawn);
  if (rectangles === session.puzzleState) {
    return session;
  }

  const newlyFitted =
    isShikakuRectangleFitting(board, drawn) &&
    !includesRectangle(session.fittedRectangles, drawn);
  const next: ShikakuSession = {
    ...moveSession(session, rectangles),
    fittedRectangles: newlyFitted
      ? [...session.fittedRectangles, drawn]
      : session.fittedRectangles,
  };
  return isShikakuSolved(board, rectangles)
    ? { ...next, status: "cleared", clearedAt: operatedAt }
    : next;
}

export function removeShikakuSessionRectangle(
  session: ShikakuSession,
  cellIndex: number,
): ShikakuSession {
  if (session.status !== "playing") {
    return session;
  }

  const rectangles = removeShikakuRectangleAt(
    session.problem.board,
    session.puzzleState,
    cellIndex,
  );
  return rectangles === session.puzzleState
    ? session
    : moveSession(session, rectangles);
}

export function canRestartShikakuSession(session: ShikakuSession): boolean {
  return session.status === "playing" && session.puzzleState.length > 0;
}

export function restartShikakuSession(session: ShikakuSession): ShikakuSession {
  return canRestartShikakuSession(session)
    ? {
        ...session,
        puzzleState: [],
        history: [],
        restartCount: session.restartCount + 1,
      }
    : session;
}

export function canUndoShikakuSession(session: ShikakuSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function undoShikakuSession(session: ShikakuSession): ShikakuSession {
  const previous = session.history.at(-1);
  if (!canUndoShikakuSession(session) || previous === undefined) {
    return session;
  }

  return {
    ...session,
    puzzleState: previous,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

export function getShikakuSessionResult(
  session: ShikakuSession,
): ShikakuSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    misplacedRectangleCount: session.fittedRectangles.filter(
      (rectangle) => !includesRectangle(session.puzzleState, rectangle),
    ).length,
    moveCount: session.moveCount,
    restartCount: session.restartCount,
    undoCount: session.undoCount,
  };
}

export function createShikakuRectangleViews(
  board: ShikakuBoard,
  rectangles: readonly ShikakuRectangle[],
): ShikakuRectangleView[] {
  return rectangles.map((rectangle) => ({
    rectangle,
    fitting: isShikakuRectangleFitting(board, rectangle),
  }));
}
