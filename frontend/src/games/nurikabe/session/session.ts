import {
  assertNurikabeProblem,
  type NurikabeProblem,
} from "@/games/nurikabe/problem/problem";
import {
  createInitialNurikabeBoard,
  type NurikabeBoard,
  type NurikabeCell,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeRuleViolations,
  findNurikabeSettledClueCells,
  isNurikabeSolved,
  listNurikabeViolatingCells,
} from "@/games/nurikabe/puzzle/rules";
import {
  extendNurikabeStroke,
  type NurikabeCycleDirection,
  type NurikabeStroke,
  startNurikabeStroke,
} from "@/games/nurikabe/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** Windows のダブルクリックの間合いの既定値にそろえる。 */
export const NURIKABE_CONSECUTIVE_PRESS_MS = 500;

/** 空白から印へ巡る途中で通る海を、消した海にも状態の知らせにも数えないよう、続けて押し始める前の状態を残す。 */
type NurikabeEditingCell = {
  cellIndex: number;
  cellBeforeEditing: NurikabeCell;
  lastPressedAt: number;
};

type NurikabeHistoryEntry = {
  board: NurikabeBoard;
  seaErasureCount: number;
};

export type NurikabeSession = GameSession<NurikabeProblem, NurikabeBoard> & {
  stroke: NurikabeStroke | null;
  strokeCount: number;
  restartCount: number;
  undoCount: number;
  history: readonly NurikabeHistoryEntry[];
  /** 続けて押している途中の `editingCell` のマスを含まない。 */
  settledSeaErasureCount: number;
  editingCell: NurikabeEditingCell | null;
};

export type NurikabeSessionResult = {
  elapsedMs: number;
  seaErasureCount: number;
  restartCount: number;
  undoCount: number;
  strokeCount: number;
};

export type NurikabeCellView = {
  cell: NurikabeCell;
  clue: number | null;
  violating: boolean;
  settled: boolean;
};

function countErasedSea(before: NurikabeBoard, after: NurikabeBoard): number {
  return before.cells.filter(
    (cell, cellIndex) => cell === "sea" && after.cells[cellIndex] !== "sea",
  ).length;
}

function isEditingCellErased(
  board: NurikabeBoard,
  editingCell: NurikabeEditingCell | null,
): boolean {
  return (
    editingCell?.cellBeforeEditing === "sea" &&
    board.cells[editingCell.cellIndex] !== "sea"
  );
}

function settleEditingCell(session: NurikabeSession): NurikabeSession {
  return {
    ...session,
    settledSeaErasureCount: getNurikabeSessionSeaErasureCount(session),
    editingCell: null,
  };
}

function clearIfSolved(
  session: NurikabeSession,
  operatedAt: number,
): NurikabeSession {
  if (!isNurikabeSolved(session.problem, session.puzzleState)) {
    return session;
  }
  return {
    ...settleEditingCell(session),
    status: "cleared",
    clearedAt: operatedAt,
    stroke: null,
  };
}

export function createNurikabeSession(
  problem: NurikabeProblem,
  startedAt: number,
): NurikabeSession {
  assertNurikabeProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createInitialNurikabeBoard(problem),
    startedAt,
    clearedAt: null,
    stroke: null,
    strokeCount: 0,
    restartCount: 0,
    undoCount: 0,
    history: [],
    settledSeaErasureCount: 0,
    editingCell: null,
  };
}

export function startNurikabeSessionStroke(
  session: NurikabeSession,
  cellIndex: number,
  direction: NurikabeCycleDirection,
  operatedAt: number,
): NurikabeSession {
  if (session.status !== "playing") {
    return session;
  }
  const started = startNurikabeStroke(
    session.problem,
    session.puzzleState,
    cellIndex,
    direction,
  );
  if (started === null) {
    return session;
  }

  const { editingCell } = session;
  const continuesEditing =
    editingCell?.cellIndex === cellIndex &&
    operatedAt - editingCell.lastPressedAt <= NURIKABE_CONSECUTIVE_PRESS_MS;
  const beforeStroke = continuesEditing ? session : settleEditingCell(session);
  return clearIfSolved(
    {
      ...beforeStroke,
      puzzleState: started.board,
      stroke: started.stroke,
      strokeCount: session.strokeCount + 1,
      history: [
        ...session.history,
        {
          board: session.puzzleState,
          seaErasureCount: getNurikabeSessionSeaErasureCount(session),
        },
      ],
      editingCell: {
        cellIndex,
        cellBeforeEditing:
          beforeStroke.editingCell?.cellBeforeEditing ?? started.stroke.from,
        lastPressedAt: operatedAt,
      },
    },
    operatedAt,
  );
}

export function extendNurikabeSessionStroke(
  session: NurikabeSession,
  cellIndex: number,
  operatedAt: number,
): NurikabeSession {
  if (session.status !== "playing" || session.stroke === null) {
    return session;
  }
  const board = extendNurikabeStroke(
    session.problem,
    session.puzzleState,
    session.stroke,
    cellIndex,
  );
  if (board === session.puzzleState) {
    return session;
  }
  // ほかのマスへ塗り広げたら、続けて同じマスを押しているとはみなさない。
  const settled = settleEditingCell(session);
  return clearIfSolved(
    {
      ...settled,
      puzzleState: board,
      settledSeaErasureCount:
        settled.settledSeaErasureCount +
        countErasedSea(session.puzzleState, board),
    },
    operatedAt,
  );
}

export function endNurikabeSessionStroke(
  session: NurikabeSession,
): NurikabeSession {
  return session.stroke === null ? session : { ...session, stroke: null };
}

export function restartNurikabeSession(
  session: NurikabeSession,
): NurikabeSession {
  if (!canRestartNurikabeSession(session)) {
    return session;
  }

  const settled = settleEditingCell(session);
  const initialBoard = createInitialNurikabeBoard(session.problem);
  return {
    ...settled,
    puzzleState: initialBoard,
    stroke: null,
    history: [],
    restartCount: session.restartCount + 1,
    settledSeaErasureCount:
      settled.settledSeaErasureCount +
      countErasedSea(session.puzzleState, initialBoard),
  };
}

export function canRestartNurikabeSession(session: NurikabeSession): boolean {
  return (
    session.status === "playing" &&
    session.puzzleState.cells.some((cell, cellIndex) =>
      session.problem.clues[cellIndex] === null ? cell !== "blank" : false,
    )
  );
}

export function undoNurikabeSession(session: NurikabeSession): NurikabeSession {
  if (session.status !== "playing") {
    return session;
  }

  const previous = session.history.at(-1);
  if (!previous) {
    return session;
  }

  return {
    ...session,
    puzzleState: previous.board,
    stroke: null,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
    // 取り消すなぞりで消した海は海に戻るので、なぞりを始める前の数から数え直す。
    settledSeaErasureCount:
      previous.seaErasureCount +
      countErasedSea(session.puzzleState, previous.board),
    editingCell: null,
  };
}

export function canUndoNurikabeSession(session: NurikabeSession): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function getNurikabeSessionSeaErasureCount(
  session: NurikabeSession,
): number {
  return (
    session.settledSeaErasureCount +
    (isEditingCellErased(session.puzzleState, session.editingCell) ? 1 : 0)
  );
}

export function getNurikabeSessionResult(
  session: NurikabeSession,
): NurikabeSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    seaErasureCount: getNurikabeSessionSeaErasureCount(session),
    restartCount: session.restartCount,
    undoCount: session.undoCount,
    strokeCount: session.strokeCount,
  };
}

export function createNurikabeCellViews(
  problem: NurikabeProblem,
  board: NurikabeBoard,
): NurikabeCellView[] {
  return createCellViews(problem, board, board);
}

function createCellViews(
  problem: NurikabeProblem,
  board: NurikabeBoard,
  noticedBoard: NurikabeBoard,
): NurikabeCellView[] {
  const violatingCells = new Set(
    listNurikabeViolatingCells(
      noticedBoard.width,
      findNurikabeRuleViolations(problem, noticedBoard),
    ),
  );
  const settledClueCells = new Set(
    findNurikabeSettledClueCells(problem, noticedBoard),
  );

  return board.cells.map(function createCellView(cell, cellIndex) {
    return {
      cell,
      clue: problem.clues[cellIndex] ?? null,
      violating: violatingCells.has(cellIndex),
      settled: settledClueCells.has(cellIndex),
    };
  });
}

export function getNurikabeSessionNoticeHeldUntil(
  session: NurikabeSession,
): number | null {
  const { editingCell, puzzleState } = session;
  if (
    session.status !== "playing" ||
    editingCell === null ||
    editingCell.cellBeforeEditing !== "blank" ||
    puzzleState.cells[editingCell.cellIndex] !== "sea"
  ) {
    return null;
  }
  return editingCell.lastPressedAt + NURIKABE_CONSECUTIVE_PRESS_MS;
}

export function getNurikabeSessionCellViews(
  session: NurikabeSession,
  now: number,
): NurikabeCellView[] {
  const { problem, puzzleState: board, editingCell } = session;
  const heldUntil = getNurikabeSessionNoticeHeldUntil(session);
  if (heldUntil === null || now >= heldUntil || editingCell === null) {
    return createCellViews(problem, board, board);
  }
  // 続けて押して印にするかもしれない海で知らせがちらつかないよう、空白とみなして知らせを求める。
  const cells = [...board.cells];
  cells[editingCell.cellIndex] = "blank";
  return createCellViews(problem, board, { ...board, cells });
}
