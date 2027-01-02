import {
  getTsumeReversiCellPosition,
  TSUME_REVERSI_BOARD_SIZE,
} from "@/games/tsume-reversi/puzzle/board";

export type TsumeReversiArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

export const tsumeReversiArrowKeys: readonly TsumeReversiArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];

/** 盤の端では動かない。 */
export function findNextTsumeReversiCell(
  cellIndex: number,
  { rowOffset, columnOffset }: TsumeReversiArrowKeyMove,
): number {
  const position = getTsumeReversiCellPosition(cellIndex);
  const row = position.row + rowOffset;
  const column = position.column + columnOffset;
  return row < 0 ||
    row >= TSUME_REVERSI_BOARD_SIZE ||
    column < 0 ||
    column >= TSUME_REVERSI_BOARD_SIZE
    ? cellIndex
    : row * TSUME_REVERSI_BOARD_SIZE + column;
}
