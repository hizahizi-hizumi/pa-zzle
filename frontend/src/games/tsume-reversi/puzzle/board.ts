import {
  createTsumeReversiCellSet,
  hasTsumeReversiCell,
  intersectsTsumeReversiCellSet,
  type TsumeReversiCellSet,
  uniteTsumeReversiCellSets,
} from "@/games/tsume-reversi/puzzle/cell-set";

export const TSUME_REVERSI_BOARD_SIZE = 6;

export const TSUME_REVERSI_CELL_COUNT = TSUME_REVERSI_BOARD_SIZE ** 2;

export type TsumeReversiSide = "black" | "white";

export type TsumeReversiBoard = Readonly<
  Record<TsumeReversiSide, TsumeReversiCellSet>
>;

export type TsumeReversiCellPosition = { row: number; column: number };

export const tsumeReversiCornerCells = [
  0,
  TSUME_REVERSI_BOARD_SIZE - 1,
  TSUME_REVERSI_CELL_COUNT - TSUME_REVERSI_BOARD_SIZE,
  TSUME_REVERSI_CELL_COUNT - 1,
] as const;

const cornerCellSet = createTsumeReversiCellSet(tsumeReversiCornerCells);

export function getOpponentTsumeReversiSide(
  side: TsumeReversiSide,
): TsumeReversiSide {
  return side === "black" ? "white" : "black";
}

export function getTsumeReversiCellPosition(
  cellIndex: number,
): TsumeReversiCellPosition {
  return {
    row: Math.floor(cellIndex / TSUME_REVERSI_BOARD_SIZE),
    column: cellIndex % TSUME_REVERSI_BOARD_SIZE,
  };
}

export function isTsumeReversiCell(cellIndex: number): boolean {
  return (
    Number.isInteger(cellIndex) &&
    cellIndex >= 0 &&
    cellIndex < TSUME_REVERSI_CELL_COUNT
  );
}

export function isTsumeReversiCorner(cellIndex: number): boolean {
  return tsumeReversiCornerCells.some((corner) => corner === cellIndex);
}

export function hasTsumeReversiCornerStone(
  board: TsumeReversiBoard,
  side: TsumeReversiSide,
): boolean {
  return intersectsTsumeReversiCellSet(board[side], cornerCellSet);
}

export function getTsumeReversiStone(
  board: TsumeReversiBoard,
  cellIndex: number,
): TsumeReversiSide | null {
  if (hasTsumeReversiCell(board.black, cellIndex)) return "black";
  return hasTsumeReversiCell(board.white, cellIndex) ? "white" : null;
}

export function getTsumeReversiOccupiedCells({
  black,
  white,
}: TsumeReversiBoard): TsumeReversiCellSet {
  return uniteTsumeReversiCellSets(black, white);
}
