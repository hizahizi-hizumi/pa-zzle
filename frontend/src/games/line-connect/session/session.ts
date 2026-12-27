import type { BoardTraceStep } from "@/games/board-finger-trace";
import type { LineConnectProblem } from "@/games/line-connect/problem/problem";
import {
  assertLineConnectBoard,
  type LineConnectDirection,
} from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  cancelLineConnectStroke,
  createLineConnectDrawing,
  endLineConnectStroke,
  type LineConnectBlockedStep,
  type LineConnectDrawing,
  type LineConnectDrawingChange,
  type LineConnectThreads,
  moveLineConnectSelection,
  releaseLineConnectSelection,
  replaceLineConnectThreads,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import { isLineConnectSolved } from "@/games/line-connect/puzzle/rules";
import {
  findLineConnectRoute,
  haveSameLineConnectCells,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type LineConnectSession = GameSession<
  LineConnectProblem,
  LineConnectDrawing
> & {
  /** つなぎ終えた線を、別の道筋でつなぎ直した回数。 */
  rerouteCount: number;
  /**
   * 線の番号の順に、最後につなぎ終えたときの道筋。まだつないでいない線は `null`。
   * どの操作で線を消した後でも、別の道筋かを比べられるように、線が消えても残す。
   */
  connectedRoutes: readonly (readonly number[] | null)[];
  undoCount: number;
  restartCount: number;
  /** 線が変わった操作の数。押してから離すまでを1回と数え、下書きの線だけの変化は数えない。 */
  inputCount: number;
  history: readonly LineConnectThreads[];
};

export type LineConnectSessionResult = {
  elapsedMs: number;
  rerouteCount: number;
  undoCount: number;
  restartCount: number;
  inputCount: number;
};

export type LineConnectSessionChange = {
  session: LineConnectSession;
  blockedStep: LineConnectBlockedStep | null;
};

export function createLineConnectSession(
  problem: LineConnectProblem,
  startedAt: number,
): LineConnectSession {
  assertLineConnectBoard(problem.board);
  return {
    status: "playing",
    problem,
    puzzleState: createLineConnectDrawing(problem.board),
    startedAt,
    clearedAt: null,
    rerouteCount: 0,
    connectedRoutes: problem.board.pairs.map(() => null),
    undoCount: 0,
    restartCount: 0,
    inputCount: 0,
    history: [],
  };
}

function rememberConnectedRoutes(
  { problem, connectedRoutes }: LineConnectSession,
  lines: LineConnectLines,
): LineConnectSession["connectedRoutes"] {
  return connectedRoutes.map(
    (previous, line) =>
      findLineConnectRoute(problem.board, lines, line) ?? previous,
  );
}

function countReroutes(
  { problem, connectedRoutes }: LineConnectSession,
  lines: LineConnectLines,
): number {
  return connectedRoutes.filter(function isRerouted(previous, line) {
    const route = findLineConnectRoute(problem.board, lines, line);
    return (
      previous !== null &&
      route !== null &&
      !haveSameLineConnectCells(previous, route)
    );
  }).length;
}

function applyDrawing(
  session: LineConnectSession,
  drawing: LineConnectDrawing,
  operatedAt: number,
): LineConnectSession {
  const { problem, puzzleState } = session;
  if (drawing === puzzleState) {
    return session;
  }
  const { lines } = drawing;
  const { lines: previousLines, bastings: previousBastings } = puzzleState;
  if (lines === previousLines && drawing.bastings === previousBastings) {
    return { ...session, puzzleState: drawing };
  }
  const recorded = {
    ...session,
    puzzleState: drawing,
    history: [
      ...session.history,
      { lines: previousLines, bastings: previousBastings },
    ],
  };
  if (lines === previousLines) {
    return recorded;
  }
  const applied = {
    ...recorded,
    rerouteCount: session.rerouteCount + countReroutes(session, lines),
    connectedRoutes: rememberConnectedRoutes(session, lines),
    inputCount: session.inputCount + 1,
  };
  return isLineConnectSolved(problem.board, lines)
    ? { ...applied, status: "cleared", clearedAt: operatedAt }
    : applied;
}

function applyDrawingChange(
  session: LineConnectSession,
  { drawing, blockedStep }: LineConnectDrawingChange,
  operatedAt: number,
): LineConnectSessionChange {
  return { session: applyDrawing(session, drawing, operatedAt), blockedStep };
}

export function beginLineConnectSessionStroke(
  session: LineConnectSession,
  cell: number,
): LineConnectSession {
  return session.status === "playing"
    ? {
        ...session,
        puzzleState: beginLineConnectStroke(session.puzzleState, cell),
      }
    : session;
}

/** 指が1回の動きで続けて移ったマスを、順にたどる。 */
export function traceLineConnectSessionStroke(
  session: LineConnectSession,
  steps: readonly BoardTraceStep[],
  operatedAt: number,
): LineConnectSessionChange {
  return steps.reduce(
    function traceStep(current: LineConnectSessionChange, step) {
      const { problem, status, puzzleState } = current.session;
      if (status !== "playing") {
        return current;
      }
      const traced = applyDrawingChange(
        current.session,
        traceLineConnectStroke(problem.board, puzzleState, step),
        operatedAt,
      );
      return {
        session: traced.session,
        blockedStep: traced.blockedStep ?? current.blockedStep,
      };
    },
    { session, blockedStep: null },
  );
}

export function endLineConnectSessionStroke(
  session: LineConnectSession,
  operatedAt: number,
): LineConnectSessionChange {
  return session.status === "playing"
    ? applyDrawingChange(
        session,
        endLineConnectStroke(session.problem.board, session.puzzleState),
        operatedAt,
      )
    : { session, blockedStep: null };
}

export function cancelLineConnectSessionStroke(
  session: LineConnectSession,
): LineConnectSession {
  const puzzleState = cancelLineConnectStroke(session.puzzleState);
  return puzzleState === session.puzzleState
    ? session
    : { ...session, puzzleState };
}

export function moveLineConnectSessionSelection(
  session: LineConnectSession,
  direction: LineConnectDirection,
  operatedAt: number,
): LineConnectSessionChange {
  return session.status === "playing"
    ? applyDrawingChange(
        session,
        moveLineConnectSelection(
          session.problem.board,
          session.puzzleState,
          direction,
        ),
        operatedAt,
      )
    : { session, blockedStep: null };
}

export function releaseLineConnectSessionSelection(
  session: LineConnectSession,
): LineConnectSession {
  const puzzleState = releaseLineConnectSelection(session.puzzleState);
  return puzzleState === session.puzzleState
    ? session
    : { ...session, puzzleState };
}

export function canUndoLineConnectSession({
  status,
  history,
}: LineConnectSession): boolean {
  return status === "playing" && history.length > 0;
}

export function undoLineConnectSession(
  session: LineConnectSession,
): LineConnectSession {
  const previous = session.history.at(-1);
  if (previous === undefined || !canUndoLineConnectSession(session)) {
    return session;
  }
  return {
    ...session,
    puzzleState: replaceLineConnectThreads(
      session.problem.board,
      session.puzzleState,
      previous,
    ),
    // 待ったで戻した道筋は、つなぎ直したことに数えず、次に比べる元にする。
    connectedRoutes: rememberConnectedRoutes(session, previous.lines),
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
  };
}

export function canRestartLineConnectSession({
  status,
  puzzleState,
}: LineConnectSession): boolean {
  return (
    status === "playing" &&
    (puzzleState.bastings.length > 0 ||
      puzzleState.lines.some((line) => line.flat().length > 0))
  );
}

export function restartLineConnectSession(
  session: LineConnectSession,
): LineConnectSession {
  if (!canRestartLineConnectSession(session)) {
    return session;
  }
  return {
    ...session,
    puzzleState: createLineConnectDrawing(session.problem.board),
    history: [],
    restartCount: session.restartCount + 1,
  };
}

export function getLineConnectSessionResult(
  session: LineConnectSession,
): LineConnectSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }
  return {
    elapsedMs,
    rerouteCount: session.rerouteCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    inputCount: session.inputCount,
  };
}
