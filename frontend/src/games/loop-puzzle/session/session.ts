import {
  assertLoopPuzzleProblem,
  type LoopPuzzleProblem,
} from "@/games/loop-puzzle/problem/problem";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import { isLoopPuzzleSolved } from "@/games/loop-puzzle/puzzle/rules";
import {
  cycleLoopPuzzleEdge,
  type LoopPuzzleCycleDirection,
  type LoopPuzzleStroke,
  moveLoopPuzzleStroke,
  startLoopPuzzleStroke,
} from "@/games/loop-puzzle/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

type LoopPuzzleActiveStroke = {
  stroke: LoopPuzzleStroke;
  edgeStatesBefore: LoopPuzzleEdgeStates;
};

/**
 * なぞりは、指を離すまで `activeStroke` に持ち、盤面が変わっていれば1回の操作として `history` に積む。
 * 同じ辺を続けて押した分は、`history` には1回の操作として積む。`repeatedEdge` は、次に押しても同じ操作に含める辺。
 */
export type LoopPuzzleSession = GameSession<
  LoopPuzzleProblem,
  LoopPuzzleEdgeStates
> & {
  inputCount: number;
  restartCount: number;
  undoCount: number;
  history: readonly LoopPuzzleEdgeStates[];
  activeStroke: LoopPuzzleActiveStroke | null;
  repeatedEdge: number | null;
};

export type LoopPuzzleSessionResult = {
  elapsedMs: number;
  restartCount: number;
  undoCount: number;
  inputCount: number;
};

/** 線や×のある盤面から始める。問題としての条件を確かめないので、遊び方の例の小さな盤面にも使える。 */
export function createLoopPuzzleSessionFromEdgeStates(
  problem: LoopPuzzleProblem,
  edgeStates: LoopPuzzleEdgeStates,
  startedAt: number,
): LoopPuzzleSession {
  return {
    status: "playing",
    problem,
    puzzleState: edgeStates,
    startedAt,
    clearedAt: null,
    inputCount: 0,
    restartCount: 0,
    undoCount: 0,
    history: [],
    activeStroke: null,
    repeatedEdge: null,
  };
}

export function createLoopPuzzleSession(
  problem: LoopPuzzleProblem,
  startedAt: number,
): LoopPuzzleSession {
  assertLoopPuzzleProblem(problem);
  return createLoopPuzzleSessionFromEdgeStates(
    problem,
    createEmptyLoopPuzzleEdgeStates(problem.board),
    startedAt,
  );
}

/** 操作した時刻。`null` なら、解けてもクリアにせず、そのまま操作を続けられる。 */
type LoopPuzzleOperatedAt = number | null;

/** 続けて押した辺が押し始める前の姿に戻ったら、待ったで戻すものを残さない。 */
function recordCycle(
  { history, puzzleState, repeatedEdge }: LoopPuzzleSession,
  edge: number,
  next: LoopPuzzleEdgeStates,
): Pick<LoopPuzzleSession, "history" | "repeatedEdge"> {
  if (repeatedEdge !== edge) {
    return { history: [...history, puzzleState], repeatedEdge: edge };
  }
  return history.at(-1)?.[edge] === next[edge]
    ? { history: history.slice(0, -1), repeatedEdge: null }
    : { history, repeatedEdge };
}

function clearIfSolved(
  session: LoopPuzzleSession,
  operatedAt: LoopPuzzleOperatedAt,
): LoopPuzzleSession {
  return operatedAt !== null &&
    isLoopPuzzleSolved(session.problem.board, session.puzzleState)
    ? {
        ...endLoopPuzzleSessionStroke(session),
        status: "cleared",
        clearedAt: operatedAt,
      }
    : session;
}

export function cycleLoopPuzzleSessionEdge(
  session: LoopPuzzleSession,
  edge: number,
  direction: LoopPuzzleCycleDirection,
  operatedAt: LoopPuzzleOperatedAt,
): LoopPuzzleSession {
  if (session.status !== "playing") {
    return session;
  }

  const settled = endLoopPuzzleSessionStroke(session);
  const puzzleState = cycleLoopPuzzleEdge(settled.puzzleState, edge, direction);
  return puzzleState === settled.puzzleState
    ? session
    : clearIfSolved(
        {
          ...settled,
          puzzleState,
          ...recordCycle(settled, edge, puzzleState),
          inputCount: settled.inputCount + 1,
        },
        operatedAt,
      );
}

export function beginLoopPuzzleSessionStroke(
  session: LoopPuzzleSession,
  dot: number,
): LoopPuzzleSession {
  if (session.status !== "playing") {
    return session;
  }
  const settled = endLoopPuzzleSessionStroke(session);
  return {
    ...settled,
    repeatedEdge: null,
    activeStroke: {
      stroke: startLoopPuzzleStroke(dot),
      edgeStatesBefore: settled.puzzleState,
    },
  };
}

export function moveLoopPuzzleSessionStroke(
  session: LoopPuzzleSession,
  dot: number,
  operatedAt: LoopPuzzleOperatedAt,
): LoopPuzzleSession {
  if (session.status !== "playing" || session.activeStroke === null) {
    return session;
  }

  const { activeStroke, problem, puzzleState } = session;
  const next = moveLoopPuzzleStroke(
    problem.board,
    { edgeStates: puzzleState, stroke: activeStroke.stroke },
    dot,
  );
  if (next.stroke === activeStroke.stroke) {
    return session;
  }
  const moved: LoopPuzzleSession = {
    ...session,
    puzzleState: next.edgeStates,
    activeStroke: { ...activeStroke, stroke: next.stroke },
  };
  return next.edgeStates === puzzleState
    ? moved
    : clearIfSolved(moved, operatedAt);
}

export function endLoopPuzzleSessionStroke(
  session: LoopPuzzleSession,
): LoopPuzzleSession {
  if (session.activeStroke === null) {
    return session;
  }

  const { edgeStatesBefore } = session.activeStroke;
  const changed = session.puzzleState.some(
    (state, edge) => state !== edgeStatesBefore[edge],
  );
  return {
    ...session,
    activeStroke: null,
    ...(changed && {
      history: [...session.history, edgeStatesBefore],
      inputCount: session.inputCount + 1,
    }),
  };
}

export function canRestartLoopPuzzleSession(
  session: LoopPuzzleSession,
): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some((state) => state !== null)
  );
}

export function restartLoopPuzzleSession(
  session: LoopPuzzleSession,
): LoopPuzzleSession {
  if (!canRestartLoopPuzzleSession(session)) {
    return session;
  }
  return {
    ...endLoopPuzzleSessionStroke(session),
    puzzleState: createEmptyLoopPuzzleEdgeStates(session.problem.board),
    history: [],
    repeatedEdge: null,
    restartCount: session.restartCount + 1,
  };
}

export function canUndoLoopPuzzleSession(session: LoopPuzzleSession): boolean {
  return (
    session.status === "playing" &&
    endLoopPuzzleSessionStroke(session).history.length > 0
  );
}

export function undoLoopPuzzleSession(
  session: LoopPuzzleSession,
): LoopPuzzleSession {
  if (session.status !== "playing") {
    return session;
  }

  const settled = endLoopPuzzleSessionStroke(session);
  const previous = settled.history.at(-1);
  return previous === undefined
    ? session
    : {
        ...settled,
        puzzleState: previous,
        history: settled.history.slice(0, -1),
        repeatedEdge: null,
        undoCount: settled.undoCount + 1,
      };
}

export function getLoopPuzzleSessionResult(
  session: LoopPuzzleSession,
): LoopPuzzleSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        restartCount: session.restartCount,
        undoCount: session.undoCount,
        inputCount: session.inputCount,
      };
}
