import {
  assertPearlLoopProblem,
  type PearlLoopProblem,
} from "@/games/pearl-loop/problem/problem";
import {
  createEmptyPearlLoopEdgeStates,
  haveSamePearlLoopEdges,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { isPearlLoopSolved } from "@/games/pearl-loop/puzzle/rules";
import {
  applyPearlLoopStroke,
  movePearlLoopStroke,
  type PearlLoopInputMode,
  type PearlLoopStrokeCells,
  pressPearlLoopEdge,
} from "@/games/pearl-loop/puzzle/transitions";
import type { PressButton } from "@/games/press-button";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

type PearlLoopActiveStroke = {
  cells: PearlLoopStrokeCells;
  edgeStatesBefore: PearlLoopEdgeStates;
};

/**
 * なぞりの結果は、指を離す前から `puzzleState` に出す。
 * 指を離すまでは `activeStroke` に持ち、離したときに盤面が変わっていれば1回の操作として `history` に積む。
 */
export type PearlLoopSession = GameSession<
  PearlLoopProblem,
  PearlLoopEdgeStates
> & {
  restartCount: number;
  undoCount: number;
  history: readonly PearlLoopEdgeStates[];
  activeStroke: PearlLoopActiveStroke | null;
};

export type PearlLoopSessionResult = {
  elapsedMs: number;
  restartCount: number;
  undoCount: number;
};

export function createPearlLoopSession(
  problem: PearlLoopProblem,
  startedAt: number,
): PearlLoopSession {
  assertPearlLoopProblem(problem);
  return {
    status: "playing",
    problem,
    puzzleState: createEmptyPearlLoopEdgeStates(problem.board),
    startedAt,
    clearedAt: null,
    restartCount: 0,
    undoCount: 0,
    history: [],
    activeStroke: null,
  };
}

function clearIfSolved(
  session: PearlLoopSession,
  operatedAt: number,
): PearlLoopSession {
  return isPearlLoopSolved(session.problem.board, session.puzzleState)
    ? {
        ...endPearlLoopSessionStroke(session),
        status: "cleared",
        clearedAt: operatedAt,
      }
    : session;
}

export function pressPearlLoopSessionEdge(
  session: PearlLoopSession,
  edge: number,
  button: PressButton,
  operatedAt: number,
  inputMode: PearlLoopInputMode = "thread",
): PearlLoopSession {
  if (session.status !== "playing") {
    return session;
  }

  const settled = endPearlLoopSessionStroke(session);
  const puzzleState = pressPearlLoopEdge(
    settled.puzzleState,
    edge,
    button,
    inputMode,
  );
  return puzzleState === settled.puzzleState
    ? session
    : clearIfSolved(
        {
          ...settled,
          puzzleState,
          history: [...settled.history, settled.puzzleState],
        },
        operatedAt,
      );
}

export function beginPearlLoopSessionStroke(
  session: PearlLoopSession,
  cell: number,
): PearlLoopSession {
  if (session.status !== "playing") {
    return session;
  }
  const settled = endPearlLoopSessionStroke(session);
  return {
    ...settled,
    activeStroke: { cells: [cell], edgeStatesBefore: settled.puzzleState },
  };
}

export function movePearlLoopSessionStroke(
  session: PearlLoopSession,
  cell: number,
  operatedAt: number,
  inputMode: PearlLoopInputMode = "thread",
): PearlLoopSession {
  if (session.status !== "playing" || session.activeStroke === null) {
    return session;
  }

  const { activeStroke, problem, puzzleState } = session;
  const cells = movePearlLoopStroke(problem.board, activeStroke.cells, cell);
  if (cells === activeStroke.cells) {
    return session;
  }
  const moved: PearlLoopSession = {
    ...session,
    activeStroke: { ...activeStroke, cells },
  };
  const traced = applyPearlLoopStroke(
    problem.board,
    activeStroke.edgeStatesBefore,
    cells,
    inputMode,
  );
  return haveSamePearlLoopEdges(traced, puzzleState)
    ? moved
    : clearIfSolved({ ...moved, puzzleState: traced }, operatedAt);
}

export function endPearlLoopSessionStroke(
  session: PearlLoopSession,
): PearlLoopSession {
  if (session.activeStroke === null) {
    return session;
  }

  const { edgeStatesBefore } = session.activeStroke;
  const changed = !haveSamePearlLoopEdges(
    session.puzzleState,
    edgeStatesBefore,
  );
  return {
    ...session,
    activeStroke: null,
    ...(changed && { history: [...session.history, edgeStatesBefore] }),
  };
}

export function canRestartPearlLoopSession(session: PearlLoopSession): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some((state) => state !== null)
  );
}

export function restartPearlLoopSession(
  session: PearlLoopSession,
): PearlLoopSession {
  if (!canRestartPearlLoopSession(session)) {
    return session;
  }
  return {
    ...session,
    puzzleState: createEmptyPearlLoopEdgeStates(session.problem.board),
    history: [],
    activeStroke: null,
    restartCount: session.restartCount + 1,
  };
}

export function canUndoPearlLoopSession(session: PearlLoopSession): boolean {
  return (
    session.status === "playing" &&
    endPearlLoopSessionStroke(session).history.length > 0
  );
}

export function undoPearlLoopSession(
  session: PearlLoopSession,
): PearlLoopSession {
  if (session.status !== "playing") {
    return session;
  }

  const settled = endPearlLoopSessionStroke(session);
  const previous = settled.history.at(-1);
  return previous === undefined
    ? session
    : {
        ...settled,
        puzzleState: previous,
        history: settled.history.slice(0, -1),
        undoCount: settled.undoCount + 1,
      };
}

export function getPearlLoopSessionResult(
  session: PearlLoopSession,
): PearlLoopSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        restartCount: session.restartCount,
        undoCount: session.undoCount,
      };
}
