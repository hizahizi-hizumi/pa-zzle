import type { PipePuzzleBoardSize } from "@/games/pipe-puzzle/problem/generation/reading-grid";
import {
  getPipePuzzleCellPosition,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";

/** 盤を裏返してから、縦横を入れ替える向き。 */
export type BoardOrientation = {
  swapsAxes: boolean;
  flipsColumns: boolean;
  flipsRows: boolean;
};

/** 回転・反転の8通り。先頭は、そのままの向き。 */
export const boardOrientations: readonly BoardOrientation[] = [
  false,
  true,
].flatMap((swapsAxes) =>
  [false, true].flatMap((flipsColumns) =>
    [false, true].map((flipsRows) => ({ swapsAxes, flipsColumns, flipsRows })),
  ),
);

/** 向きを変えた盤の大きさと、元のマスの番号の順に並べた、移る先のマスの番号。 */
export function mapPipePuzzleCells(
  { columns, rows }: PipePuzzleBoardSize,
  { swapsAxes, flipsColumns, flipsRows }: BoardOrientation,
): PipePuzzleBoardSize & { targetCells: readonly number[] } {
  const targetCells = Array.from({ length: columns * rows }, (_, cell) => {
    const position = getPipePuzzleCellPosition({ columns }, cell);
    const column = flipsColumns
      ? columns - 1 - position.column
      : position.column;
    const row = flipsRows ? rows - 1 - position.row : position.row;
    return swapsAxes ? column * rows + row : row * columns + column;
  });
  return swapsAxes
    ? { columns: rows, rows: columns, targetCells }
    : { columns, rows, targetCells };
}

/** パイプの種類だけを移す。パイプの向きは持たないので、向きの答えは盤と一緒に変わる。 */
export function orientPipePuzzleBoard(
  board: PipePuzzleBoard,
  orientation: BoardOrientation,
): PipePuzzleBoard {
  const { columns, rows, targetCells } = mapPipePuzzleCells(board, orientation);
  const pipes = [...board.pipes];
  targetCells.forEach((target, cell) => {
    pipes[target] = board.pipes[cell]!;
  });
  return { columns, rows, pipes };
}
