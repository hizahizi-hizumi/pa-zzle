import {
  getMagicSquareLineCellIndices,
  getMagicSquareMagicSum,
  getMagicSquareMaxValue,
  isMagicSquareCellIndex,
  isMagicSquareValue,
  listMagicSquareLines,
  listMagicSquareLinesThroughCell,
  type MagicSquareBoard,
  type MagicSquareCell,
  type MagicSquareLine,
} from "@/games/magic-square/puzzle/board";
import type {
  MagicSquareMemo,
  MagicSquareState,
} from "@/games/magic-square/puzzle/state";

/**
 * 今の盤面だけから決まる列の状態。答えとは照合しない。
 * - `incomplete`: 空きがあり、今の合計はそろえる合計に届いていない。
 * - `matched`: 埋まって、そろえる合計と一致した。
 * - `unmatched`: 埋まったのに、そろえる合計と違う。
 * - `overreached`: 空きがあるのに、今の合計がそろえる合計に届いた・超えた。空きには1以上が入るので、もうそろわない。
 */
export type MagicSquareLineStatus =
  | "incomplete"
  | "matched"
  | "unmatched"
  | "overreached";

export type MagicSquareValueState = "available" | "selected" | "used";

export const MAGIC_SQUARE_MEMO_CAPACITY = 4;

export type MagicSquareLineEvaluation = {
  line: MagicSquareLine;
  sum: number;
  emptyCount: number;
  status: MagicSquareLineStatus;
};

export function isMagicSquareGivenCell(
  givens: MagicSquareBoard,
  cellIndex: number,
): boolean {
  return (givens.cells[cellIndex] ?? null) !== null;
}

export function findMagicSquareValueCell(
  board: MagicSquareBoard,
  value: number,
): number | null {
  const cellIndex = board.cells.indexOf(value);
  return cellIndex < 0 ? null : cellIndex;
}

export function listMagicSquareUsedValues(
  board: MagicSquareBoard,
): ReadonlySet<number> {
  return new Set(board.cells.filter((cell) => cell !== null));
}

function isEditableCell(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
): boolean {
  return (
    isMagicSquareCellIndex(state.size, cellIndex) &&
    !isMagicSquareGivenCell(givens, cellIndex)
  );
}

export function listMagicSquareValueStates(
  givens: MagicSquareBoard,
  board: MagicSquareBoard,
  selectedCellIndex: number | null,
): MagicSquareValueState[] {
  const cellByValue = new Map(
    board.cells.flatMap((cell, cellIndex) =>
      cell === null ? [] : [[cell, cellIndex] as const],
    ),
  );
  return Array.from(
    { length: getMagicSquareMaxValue(board.size) },
    (_, index): MagicSquareValueState => {
      const cellIndex = cellByValue.get(index + 1);
      if (cellIndex === undefined) {
        return "available";
      }
      return cellIndex === selectedCellIndex &&
        !isMagicSquareGivenCell(givens, cellIndex)
        ? "selected"
        : "used";
    },
  );
}

export function listMagicSquareMemoValueStates(
  board: MagicSquareState,
  selectedCellIndex: number | null,
): MagicSquareValueState[] {
  const usedValues = listMagicSquareUsedValues(board);
  const memo =
    selectedCellIndex === null || board.cells[selectedCellIndex] !== null
      ? []
      : (board.memos[selectedCellIndex] ?? []);
  return Array.from(
    { length: getMagicSquareMaxValue(board.size) },
    (_, index): MagicSquareValueState => {
      const value = index + 1;
      if (usedValues.has(value)) {
        return "used";
      }
      return memo.includes(value) ? "selected" : "available";
    },
  );
}

export function canPlaceMagicSquareValue(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
  value: number,
): boolean {
  return (
    isEditableCell(givens, state, cellIndex) &&
    isMagicSquareValue(state.size, value) &&
    findMagicSquareValueCell(state, value) === null
  );
}

function withCell(
  cells: readonly MagicSquareCell[],
  cellIndex: number,
  cell: MagicSquareCell,
): MagicSquareCell[] {
  const next = [...cells];
  next[cellIndex] = cell;
  return next;
}

function removeValueFromMemos(
  memos: readonly MagicSquareMemo[],
  value: number,
): readonly MagicSquareMemo[] {
  return memos.some((memo) => memo.includes(value))
    ? memos.map((memo) =>
        memo.includes(value) ? memo.filter((note) => note !== value) : memo,
      )
    : memos;
}

export function placeMagicSquareValue(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
  value: number,
): MagicSquareState {
  if (!canPlaceMagicSquareValue(givens, state, cellIndex, value)) {
    return state;
  }
  return {
    ...state,
    cells: withCell(state.cells, cellIndex, value),
    memos: removeValueFromMemos(state.memos, value),
  };
}

export function removeMagicSquareValue(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
): MagicSquareState {
  if (
    !isEditableCell(givens, state, cellIndex) ||
    state.cells[cellIndex] === null
  ) {
    return state;
  }
  return { ...state, cells: withCell(state.cells, cellIndex, null) };
}

export function enterMagicSquareValue(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
  value: number,
): MagicSquareState {
  return state.cells[cellIndex] === value
    ? removeMagicSquareValue(givens, state, cellIndex)
    : placeMagicSquareValue(givens, state, cellIndex, value);
}

export type MagicSquareMemoRejection = "not-empty-cell" | "used-value" | "full";

export function findMagicSquareMemoRejection(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
  value: number,
): MagicSquareMemoRejection | null {
  if (
    !isEditableCell(givens, state, cellIndex) ||
    state.cells[cellIndex] !== null
  ) {
    return "not-empty-cell";
  }
  if (
    !isMagicSquareValue(state.size, value) ||
    findMagicSquareValueCell(state, value) !== null
  ) {
    return "used-value";
  }
  const memo = state.memos[cellIndex] ?? [];
  return memo.includes(value) || memo.length < MAGIC_SQUARE_MEMO_CAPACITY
    ? null
    : "full";
}

export function canToggleMagicSquareMemo(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
  value: number,
): boolean {
  return findMagicSquareMemoRejection(givens, state, cellIndex, value) === null;
}

export function toggleMagicSquareMemo(
  givens: MagicSquareBoard,
  state: MagicSquareState,
  cellIndex: number,
  value: number,
): MagicSquareState {
  if (!canToggleMagicSquareMemo(givens, state, cellIndex, value)) {
    return state;
  }
  const memo = state.memos[cellIndex] ?? [];
  const nextMemo = memo.includes(value)
    ? memo.filter((note) => note !== value)
    : [...memo, value].sort((left, right) => left - right);
  return {
    ...state,
    memos: state.memos.map((current, index) =>
      index === cellIndex ? nextMemo : current,
    ),
  };
}

function getLineStatus(
  sum: number,
  emptyCount: number,
  magicSum: number,
): MagicSquareLineStatus {
  if (emptyCount === 0) {
    return sum === magicSum ? "matched" : "unmatched";
  }
  return sum >= magicSum ? "overreached" : "incomplete";
}

export function evaluateMagicSquareLine(
  board: MagicSquareBoard,
  line: MagicSquareLine,
): MagicSquareLineEvaluation {
  const cells = getMagicSquareLineCellIndices(board.size, line).map(
    (cellIndex) => board.cells[cellIndex] ?? null,
  );
  const sum = cells.reduce<number>((total, cell) => total + (cell ?? 0), 0);
  const emptyCount = cells.filter((cell) => cell === null).length;
  return {
    line,
    sum,
    emptyCount,
    status: getLineStatus(sum, emptyCount, getMagicSquareMagicSum(board.size)),
  };
}

export function listMagicSquareLineEvaluations(
  board: MagicSquareBoard,
): MagicSquareLineEvaluation[] {
  return listMagicSquareLines(board.size).map((line) =>
    evaluateMagicSquareLine(board, line),
  );
}

export function isMagicSquareLineViolation(
  status: MagicSquareLineStatus,
): boolean {
  return status === "unmatched" || status === "overreached";
}

function getLineVerdict(
  status: MagicSquareLineStatus,
): "matched" | "violation" | "none" {
  if (status === "matched") {
    return "matched";
  }
  return isMagicSquareLineViolation(status) ? "violation" : "none";
}

export function changesMagicSquareLineVerdict(
  board: MagicSquareBoard,
  cellIndex: number,
): boolean {
  if ((board.cells[cellIndex] ?? null) === null) {
    return false;
  }
  const emptied = { ...board, cells: board.cells.with(cellIndex, null) };
  return listMagicSquareLinesThroughCell(board.size, cellIndex).some(
    (line) =>
      getLineVerdict(evaluateMagicSquareLine(board, line).status) !==
      getLineVerdict(evaluateMagicSquareLine(emptied, line).status),
  );
}

export function isMagicSquareSolved(board: MagicSquareBoard): boolean {
  const filled = board.cells.every(
    (cell) => cell !== null && isMagicSquareValue(board.size, cell),
  );
  return (
    filled &&
    listMagicSquareUsedValues(board).size === board.cells.length &&
    listMagicSquareLineEvaluations(board).every(
      ({ status }) => status === "matched",
    )
  );
}
