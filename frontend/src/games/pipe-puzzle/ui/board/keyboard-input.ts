import {
  getPipePuzzleCellPosition,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";

export type PipePuzzleArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

export const pipePuzzleArrowKeys: readonly PipePuzzleArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];

/** 盤の端では動かない。 */
export function findNextPipePuzzleCell(
  board: PipePuzzleBoard,
  cellIndex: number,
  { rowOffset, columnOffset }: PipePuzzleArrowKeyMove,
): number {
  const position = getPipePuzzleCellPosition(board, cellIndex);
  const row = position.row + rowOffset;
  const column = position.column + columnOffset;
  return row < 0 || row >= board.rows || column < 0 || column >= board.columns
    ? cellIndex
    : row * board.columns + column;
}

export const PIPE_PUZZLE_LOCK_KEY = "L";

export function isPipePuzzleLockKey(key: string): boolean {
  return key.toUpperCase() === PIPE_PUZZLE_LOCK_KEY;
}
