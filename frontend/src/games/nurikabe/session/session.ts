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
  findNurikabeClosedIslandClueCells,
  findNurikabeRuleViolations,
  isNurikabeSolved,
  listNurikabeViolatingCells,
} from "@/games/nurikabe/puzzle/rules";
import {
  endNurikabeStroke,
  extendNurikabeStroke,
  type NurikabeInputMode,
  type NurikabeStroke,
  startNurikabeStroke,
} from "@/games/nurikabe/puzzle/transitions";
import type { PressButton } from "@/games/press-button";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** Windows のダブルクリックの間合いの既定値にそろえる。 */
export const NURIKABE_CONSECUTIVE_PRESS_MS = 500;

/** 押し間違えてすぐに押し直した壁を、消した壁にも状態の知らせにも数えないよう、続けて押し始める前の状態を残す。 */
type NurikabeEditingCell = {
  cellIndex: number;
  cellBeforeEditing: NurikabeCell;
  lastPressedAt: number;
  /** 続けて押した分をまとめて取り消せるよう、押し始める前の盤面を待ったの対象に入れたかを残す。 */
  undoable: boolean;
};

type NurikabeSessionStroke = NurikabeStroke & {
  /** 盤面を変えずに終わるなぞりを、操作の数にも待ったの対象にも入れない。 */
  counted: boolean;
  undoable: boolean;
};

export type NurikabeSession = GameSession<NurikabeProblem, NurikabeBoard> & {
  stroke: NurikabeSessionStroke | null;
  strokeCount: number;
  restartCount: number;
  undoCount: number;
  /** 待ったで戻る盤面を、古い順に持つ。 */
  history: readonly NurikabeBoard[];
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
  closesIsland: boolean;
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

type UndoableStep = Pick<NurikabeSession, "history" | "editingCell"> & {
  strokeUndoable: boolean;
};

/** 1回のなぞりと、続けて押した分は、それぞれ1回の待ったで取り消す。 */
function recordUndoableStep(
  session: NurikabeSession,
  stroke: NurikabeSessionStroke,
  board: NurikabeBoard,
): UndoableStep {
  const { history, editingCell } = session;
  if (stroke.undoable) {
    return { history, editingCell, strokeUndoable: true };
  }
  if (editingCell?.undoable) {
    const { cellIndex, cellBeforeEditing } = editingCell;
    // 続けて押して元の状態に戻ったら、取り消しても何も変わらない待ったを残さない。
    return board.cells[cellIndex] === cellBeforeEditing
      ? {
          history: history.slice(0, -1),
          editingCell: { ...editingCell, undoable: false },
          strokeUndoable: false,
        }
      : { history, editingCell, strokeUndoable: true };
  }
  return {
    history: [...history, session.puzzleState],
    editingCell: editingCell && { ...editingCell, undoable: true },
    strokeUndoable: true,
  };
}

function changeBoardByStroke(
  session: NurikabeSession,
  stroke: NurikabeSessionStroke,
  board: NurikabeBoard,
  operatedAt: number,
): NurikabeSession {
  if (board === session.puzzleState) {
    return { ...session, stroke };
  }
  const { history, editingCell, strokeUndoable } = recordUndoableStep(
    session,
    stroke,
    board,
  );
  return clearIfSolved(
    {
      ...session,
      puzzleState: board,
      stroke: { ...stroke, counted: true, undoable: strokeUndoable },
      strokeCount: session.strokeCount + (stroke.counted ? 0 : 1),
      history,
      editingCell,
    },
    operatedAt,
  );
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
  button: PressButton,
  operatedAt: number,
  inputMode: NurikabeInputMode = "sea",
): NurikabeSession {
  if (session.status !== "playing") {
    return session;
  }
  const started = startNurikabeStroke(
    session.problem,
    session.puzzleState,
    cellIndex,
    button,
    inputMode,
  );
  if (started === null) {
    return session;
  }

  const { editingCell } = session;
  const continuesEditing =
    editingCell?.cellIndex === cellIndex &&
    operatedAt - editingCell.lastPressedAt <= NURIKABE_CONSECUTIVE_PRESS_MS;
  const beforeStroke = continuesEditing ? session : settleEditingCell(session);
  return changeBoardByStroke(
    {
      ...beforeStroke,
      editingCell: {
        cellIndex,
        cellBeforeEditing:
          beforeStroke.editingCell?.cellBeforeEditing ??
          session.puzzleState.cells[cellIndex] ??
          "blank",
        lastPressedAt: operatedAt,
        undoable: beforeStroke.editingCell?.undoable ?? false,
      },
    },
    { ...started.stroke, counted: false, undoable: false },
    started.board,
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
  const { board, stroke } = extendNurikabeStroke(
    session.problem,
    session.puzzleState,
    session.stroke,
    cellIndex,
  );
  if (board === session.puzzleState && stroke === session.stroke) {
    return session;
  }
  // ほかのマスへ塗り広げたら、続けて同じマスを押しているとはみなさない。
  return changeBoardByStroke(
    settleEditingCell(session),
    { ...session.stroke, ...stroke },
    board,
    operatedAt,
  );
}

export function endNurikabeSessionStroke(
  session: NurikabeSession,
  operatedAt: number,
): NurikabeSession {
  const { stroke } = session;
  if (stroke === null) {
    return session;
  }
  const ended = changeBoardByStroke(
    session,
    stroke,
    endNurikabeStroke(session.problem, session.puzzleState, stroke),
    operatedAt,
  );
  return { ...ended, stroke: null };
}

/** 指を取られて終わったなぞりでは、離すまで待っていた塗り替えをしない。 */
export function cancelNurikabeSessionStroke(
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

  const { puzzleState: board } = session;
  const previousBoard = session.history.at(-1);
  if (!previousBoard) {
    return session;
  }

  return {
    ...session,
    puzzleState: previousBoard,
    stroke: null,
    history: session.history.slice(0, -1),
    undoCount: session.undoCount + 1,
    // 取り消す操作で消した壁は、壁に戻るので数から外す。
    settledSeaErasureCount:
      getNurikabeSessionSeaErasureCount(session) -
      countErasedSea(previousBoard, board) +
      countErasedSea(board, previousBoard),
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
  // 続けて押している間は、空白とみなした盤面で閉じていても、いま壁にした所で数が足りなくなった庭を含めない。
  const closedOnBoard = new Set(
    findNurikabeClosedIslandClueCells(problem, board),
  );
  const closedClueCells = new Set(
    findNurikabeClosedIslandClueCells(problem, noticedBoard).filter(
      (cellIndex) => closedOnBoard.has(cellIndex),
    ),
  );

  return board.cells.map(function createCellView(cell, cellIndex) {
    return {
      cell,
      clue: problem.clues[cellIndex] ?? null,
      violating: violatingCells.has(cellIndex),
      closesIsland: closedClueCells.has(cellIndex),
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

export function getNurikabeSessionNoticedBoard(
  session: NurikabeSession,
  now: number,
): NurikabeBoard {
  const { puzzleState: board, editingCell } = session;
  const heldUntil = getNurikabeSessionNoticeHeldUntil(session);
  if (heldUntil === null || now >= heldUntil || editingCell === null) {
    return board;
  }
  // 押し間違えてすぐ消すかもしれない壁で知らせがちらつかないよう、空白とみなして知らせを求める。
  const cells = [...board.cells];
  cells[editingCell.cellIndex] = "blank";
  return { ...board, cells };
}

export function getNurikabeSessionCellViews(
  session: NurikabeSession,
  now: number,
): NurikabeCellView[] {
  return createCellViews(
    session.problem,
    session.puzzleState,
    getNurikabeSessionNoticedBoard(session, now),
  );
}
