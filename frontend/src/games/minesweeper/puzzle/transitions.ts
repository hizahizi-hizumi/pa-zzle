import {
  assertMinesweeperCellIndex,
  type MinesweeperBoard,
} from "@/games/minesweeper/puzzle/board";
import {
  collectMinesweeperRevealCellIndices,
  getAdjacentMinesweeperMineCount,
  inspectMinesweeperNeighbors,
  isMinesweeperCellOpenable,
  isMinesweeperMine,
} from "@/games/minesweeper/puzzle/rules";
import type { MinesweeperPuzzleState } from "@/games/minesweeper/puzzle/state";

function mergeCellIndices(
  currentCellIndices: readonly number[],
  addedCellIndices: readonly number[],
): number[] {
  return [...new Set([...currentCellIndices, ...addedCellIndices])].sort(
    (left, right) => left - right,
  );
}

function openMinesweeperCells(
  board: MinesweeperBoard,
  state: MinesweeperPuzzleState,
  cellIndices: readonly number[],
): MinesweeperPuzzleState {
  const steppedMineCellIndices = cellIndices.filter((cellIndex) =>
    isMinesweeperMine(board, cellIndex),
  );
  const revealedCellIndices = collectMinesweeperRevealCellIndices(
    board,
    cellIndices.filter((cellIndex) => !isMinesweeperMine(board, cellIndex)),
    state.flaggedCellIndices,
  );

  return {
    ...state,
    revealedCellIndices: mergeCellIndices(
      state.revealedCellIndices,
      revealedCellIndices,
    ),
    steppedMineCellIndices: mergeCellIndices(
      state.steppedMineCellIndices,
      steppedMineCellIndices,
    ),
  };
}

export function revealMinesweeperCell(
  board: MinesweeperBoard,
  state: MinesweeperPuzzleState,
  cellIndex: number,
): MinesweeperPuzzleState {
  assertMinesweeperCellIndex(board, cellIndex);

  if (!isMinesweeperCellOpenable(state, cellIndex)) {
    return state;
  }

  return openMinesweeperCells(board, state, [cellIndex]);
}

export function toggleMinesweeperFlag(
  board: MinesweeperBoard,
  state: MinesweeperPuzzleState,
  cellIndex: number,
): MinesweeperPuzzleState {
  assertMinesweeperCellIndex(board, cellIndex);

  if (
    state.revealedCellIndices.includes(cellIndex) ||
    state.steppedMineCellIndices.includes(cellIndex)
  ) {
    return state;
  }

  if (state.flaggedCellIndices.includes(cellIndex)) {
    return {
      ...state,
      flaggedCellIndices: state.flaggedCellIndices.filter(
        (flaggedCellIndex) => flaggedCellIndex !== cellIndex,
      ),
    };
  }

  return {
    ...state,
    flaggedCellIndices: [...state.flaggedCellIndices, cellIndex].sort(
      (left, right) => left - right,
    ),
  };
}

export function chordMinesweeperCell(
  board: MinesweeperBoard,
  state: MinesweeperPuzzleState,
  cellIndex: number,
): MinesweeperPuzzleState {
  assertMinesweeperCellIndex(board, cellIndex);

  if (!state.revealedCellIndices.includes(cellIndex)) {
    return state;
  }

  const mineCount = getAdjacentMinesweeperMineCount(board, cellIndex);
  if (mineCount === 0) {
    return state;
  }

  const { markedMineCount, openableCellIndices } = inspectMinesweeperNeighbors(
    board,
    state,
    cellIndex,
  );
  if (markedMineCount !== mineCount || openableCellIndices.length === 0) {
    return state;
  }

  return openMinesweeperCells(board, state, openableCellIndices);
}
