import {
  assertFleetPuzzleProblem,
  type FleetPuzzleProblem,
} from "@/games/fleet-puzzle/problem/problem";
import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import { isFleetPuzzleSolved } from "@/games/fleet-puzzle/puzzle/rules";
import {
  fillFleetPuzzleLineWater,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** 解けた盤面にした最後の船のマスと、その時刻。 */
type FleetPuzzlePendingClear = { cellIndex: number; solvedAt: number };

export type FleetPuzzleSession = GameSession<
  FleetPuzzleProblem,
  FleetPuzzleMarks
> & {
  inputCount: number;
  restartCount: number;
  undoCount: number;
  history: readonly FleetPuzzleMarks[];
  /**
   * 1マスを船にして盤面が解けても、海へ進める途中で船を通っただけかもしれないので、ここに残してクリアを待つ。
   * 続けて同じマスを海にすれば取り消し、ほかの操作をするか `confirmFleetPuzzleSessionClear` を呼べばクリアにする。
   */
  pendingClear: FleetPuzzlePendingClear | null;
};

export type FleetPuzzleSessionResult = {
  elapsedMs: number;
  restartCount: number;
  undoCount: number;
  inputCount: number;
};

export function createFleetPuzzleSession(
  problem: FleetPuzzleProblem,
  startedAt: number,
): FleetPuzzleSession {
  assertFleetPuzzleProblem(problem);
  return {
    status: "playing",
    problem,
    puzzleState: createInitialFleetPuzzleMarks(problem.board),
    startedAt,
    clearedAt: null,
    inputCount: 0,
    restartCount: 0,
    undoCount: 0,
    history: [],
    pendingClear: null,
  };
}

function clearSession(
  session: FleetPuzzleSession,
  clearedAt: number,
): FleetPuzzleSession {
  return { ...session, status: "cleared", clearedAt, pendingClear: null };
}

export function confirmFleetPuzzleSessionClear(
  session: FleetPuzzleSession,
): FleetPuzzleSession {
  return session.pendingClear === null
    ? session
    : clearSession(session, session.pendingClear.solvedAt);
}

function findSoleNewShipCell(
  previous: FleetPuzzleMarks,
  next: FleetPuzzleMarks,
): number | null {
  const changed = next.flatMap((mark, cellIndex) =>
    mark === previous[cellIndex] ? [] : [cellIndex],
  );
  const [cellIndex] = changed;
  return changed.length === 1 &&
    cellIndex !== undefined &&
    next[cellIndex] === "ship"
    ? cellIndex
    : null;
}

function applyInput(
  session: FleetPuzzleSession,
  marks: FleetPuzzleMarks,
  operatedAt: number,
): FleetPuzzleSession {
  if (marks === session.puzzleState) {
    return session;
  }

  const next: FleetPuzzleSession = {
    ...session,
    puzzleState: marks,
    inputCount: session.inputCount + 1,
    history: [...session.history, session.puzzleState],
    pendingClear: null,
  };
  if (!isFleetPuzzleSolved(session.problem.board, marks)) {
    return next;
  }

  const passingCell = findSoleNewShipCell(session.puzzleState, marks);
  return passingCell === null
    ? clearSession(next, operatedAt)
    : {
        ...next,
        pendingClear: { cellIndex: passingCell, solvedAt: operatedAt },
      };
}

/** `cellIndices` は、なぞりの始めのマスから通った順のマス。1マスを押すだけなら、そのマスだけを渡す。 */
export function paintFleetPuzzleSessionStroke(
  session: FleetPuzzleSession,
  cellIndices: readonly number[],
  operatedAt: number,
): FleetPuzzleSession {
  if (session.status !== "playing") {
    return session;
  }
  if (
    session.pendingClear !== null &&
    session.pendingClear.cellIndex !== cellIndices[0]
  ) {
    return confirmFleetPuzzleSessionClear(session);
  }

  return applyInput(
    session,
    paintFleetPuzzleStroke(
      session.problem.board,
      session.puzzleState,
      cellIndices,
    ),
    operatedAt,
  );
}

export function fillFleetPuzzleSessionLineWater(
  session: FleetPuzzleSession,
  line: FleetPuzzleLine,
  operatedAt: number,
): FleetPuzzleSession {
  if (session.status !== "playing") {
    return session;
  }
  if (session.pendingClear !== null) {
    return confirmFleetPuzzleSessionClear(session);
  }

  return applyInput(
    session,
    fillFleetPuzzleLineWater(session.problem.board, session.puzzleState, line),
    operatedAt,
  );
}

export function canUndoFleetPuzzleSession(
  session: FleetPuzzleSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function undoFleetPuzzleSession(
  session: FleetPuzzleSession,
  operatedAt: number,
): FleetPuzzleSession {
  const previous = session.history.at(-1);
  if (previous === undefined || !canUndoFleetPuzzleSession(session)) {
    return session;
  }

  const next: FleetPuzzleSession = {
    ...session,
    puzzleState: previous,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
    pendingClear: null,
  };
  // 解けた盤面の船を海へ進めた後の待ったでは、押し進める途中ではなく、解けた盤面を選んで戻している。
  return isFleetPuzzleSolved(session.problem.board, previous)
    ? clearSession(next, operatedAt)
    : next;
}

export function canRestartFleetPuzzleSession(
  session: FleetPuzzleSession,
): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.some(
      (mark, cellIndex) =>
        mark !== null && session.problem.board.givens[cellIndex] === null,
    )
  );
}

export function restartFleetPuzzleSession(
  session: FleetPuzzleSession,
): FleetPuzzleSession {
  return canRestartFleetPuzzleSession(session)
    ? {
        ...session,
        puzzleState: createInitialFleetPuzzleMarks(session.problem.board),
        history: [],
        restartCount: session.restartCount + 1,
        pendingClear: null,
      }
    : session;
}

export function getFleetPuzzleSessionResult(
  session: FleetPuzzleSession,
): FleetPuzzleSessionResult | null {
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
