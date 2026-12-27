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
  cyclePearlLoopEdge,
  movePearlLoopStroke,
  type PearlLoopStrokeCells,
  tapPearlLoopEdge,
} from "@/games/pearl-loop/puzzle/transitions";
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

function changeEdge(
  session: PearlLoopSession,
  operatedAt: number,
  change: (edgeStates: PearlLoopEdgeStates) => PearlLoopEdgeStates,
): PearlLoopSession {
  if (session.status !== "playing") {
    return session;
  }

  const settled = endPearlLoopSessionStroke(session);
  const puzzleState = change(settled.puzzleState);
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

export function tapPearlLoopSessionEdge(
  session: PearlLoopSession,
  edge: number,
  operatedAt: number,
): PearlLoopSession {
  return changeEdge(session, operatedAt, (edgeStates) =>
    tapPearlLoopEdge(edgeStates, edge),
  );
}

export function cyclePearlLoopSessionEdge(
  session: PearlLoopSession,
  edge: number,
  operatedAt: number,
): PearlLoopSession {
  return changeEdge(session, operatedAt, (edgeStates) =>
    cyclePearlLoopEdge(edgeStates, edge),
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
): PearlLoopSession {
  if (session.status !== "playing" || session.activeStroke === null) {
    return session;
  }

  const { activeStroke, problem } = session;
  const cells = movePearlLoopStroke(problem.board, activeStroke.cells, cell);
  return cells === activeStroke.cells
    ? session
    : clearIfSolved(
        {
          ...session,
          puzzleState: applyPearlLoopStroke(
            problem.board,
            activeStroke.edgeStatesBefore,
            cells,
          ),
          activeStroke: { ...activeStroke, cells },
        },
        operatedAt,
      );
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

/** 今のなぞりが消している糸。指を離すまでは、離せば消えることを示し、行き過ぎれば引いた糸に戻る。 */
export function listPearlLoopErasingEdges({
  puzzleState,
  activeStroke,
}: PearlLoopSession): number[] {
  return (activeStroke?.edgeStatesBefore ?? []).flatMap((before, edge) =>
    before === "thread" && puzzleState[edge] !== "thread" ? [edge] : [],
  );
}

/** 端末がなぞりを打ち切ったときに、なぞる前の盤面へ戻す。 */
export function cancelPearlLoopSessionStroke(
  session: PearlLoopSession,
): PearlLoopSession {
  return session.activeStroke === null
    ? session
    : {
        ...session,
        puzzleState: session.activeStroke.edgeStatesBefore,
        activeStroke: null,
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
