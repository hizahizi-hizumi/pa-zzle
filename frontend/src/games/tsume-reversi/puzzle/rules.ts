import {
  getOpponentTsumeReversiSide,
  getTsumeReversiCellPosition,
  getTsumeReversiOccupiedCells,
  isTsumeReversiCell,
  TSUME_REVERSI_BOARD_SIZE,
  TSUME_REVERSI_CELL_COUNT,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import {
  createTsumeReversiCellSet,
  emptyTsumeReversiCellSet,
  hasTsumeReversiCell,
  isEmptyTsumeReversiCellSet,
  subtractTsumeReversiCellSet,
  type TsumeReversiCellSet,
  uniteTsumeReversiCellSets,
} from "@/games/tsume-reversi/puzzle/cell-set";

export type TsumeReversiMove = {
  cellIndex: number;
  /** はさんで色が変わる石。 */
  flipped: TsumeReversiCellSet;
};

const directions = [
  { row: -1, column: -1 },
  { row: -1, column: 0 },
  { row: -1, column: 1 },
  { row: 0, column: -1 },
  { row: 0, column: 1 },
  { row: 1, column: -1 },
  { row: 1, column: 0 },
  { row: 1, column: 1 },
] as const;

/** マスごとの、8方向の盤の端までのマス。はさめる石が無い、1マスだけの方向は除く。 */
const raysByCell: readonly (readonly (readonly number[])[])[] = Array.from(
  { length: TSUME_REVERSI_CELL_COUNT },
  (_, cellIndex) =>
    directions
      .map((direction) => listRay(cellIndex, direction))
      .filter((ray) => ray.length > 1),
);

const cellSets = Array.from(
  { length: TSUME_REVERSI_CELL_COUNT },
  (_, cellIndex) => createTsumeReversiCellSet([cellIndex]),
);

function listRay(
  cellIndex: number,
  direction: (typeof directions)[number],
): number[] {
  const ray: number[] = [];
  const start = getTsumeReversiCellPosition(cellIndex);
  let row = start.row + direction.row;
  let column = start.column + direction.column;
  while (
    row >= 0 &&
    row < TSUME_REVERSI_BOARD_SIZE &&
    column >= 0 &&
    column < TSUME_REVERSI_BOARD_SIZE
  ) {
    ray.push(row * TSUME_REVERSI_BOARD_SIZE + column);
    row += direction.row;
    column += direction.column;
  }
  return ray;
}

/** `ray` の手前から続く相手の石のうち、自分の石で閉じられている個数。 */
function countFlippedOnRay(
  ray: readonly number[],
  own: TsumeReversiCellSet,
  opponent: TsumeReversiCellSet,
): number {
  let count = 0;
  for (const cellIndex of ray) {
    if (hasTsumeReversiCell(opponent, cellIndex)) count += 1;
    else return hasTsumeReversiCell(own, cellIndex) ? count : 0;
  }
  return 0;
}

function collectFlipped(
  board: TsumeReversiBoard,
  side: TsumeReversiSide,
  cellIndex: number,
): TsumeReversiCellSet {
  const own = board[side];
  const opponent = board[getOpponentTsumeReversiSide(side)];
  let flipped = emptyTsumeReversiCellSet;
  for (const ray of raysByCell[cellIndex]!) {
    const flippedCount = countFlippedOnRay(ray, own, opponent);
    for (let order = 0; order < flippedCount; order += 1) {
      flipped = uniteTsumeReversiCellSets(flipped, cellSets[ray[order]!]!);
    }
  }
  return flipped;
}

/** 相手の石をはさめないマスと、石のあるマスと、盤の外では null。 */
export function findTsumeReversiMove(
  board: TsumeReversiBoard,
  side: TsumeReversiSide,
  cellIndex: number,
): TsumeReversiMove | null {
  if (
    !isTsumeReversiCell(cellIndex) ||
    hasTsumeReversiCell(getTsumeReversiOccupiedCells(board), cellIndex)
  ) {
    return null;
  }
  const flipped = collectFlipped(board, side, cellIndex);
  return isEmptyTsumeReversiCellSet(flipped) ? null : { cellIndex, flipped };
}

/** マスの番号の小さい順。 */
export function listTsumeReversiMoves(
  board: TsumeReversiBoard,
  side: TsumeReversiSide,
): TsumeReversiMove[] {
  const occupied = getTsumeReversiOccupiedCells(board);
  const moves: TsumeReversiMove[] = [];
  for (let cellIndex = 0; cellIndex < TSUME_REVERSI_CELL_COUNT; cellIndex++) {
    if (hasTsumeReversiCell(occupied, cellIndex)) continue;
    const flipped = collectFlipped(board, side, cellIndex);
    if (!isEmptyTsumeReversiCellSet(flipped)) {
      moves.push({ cellIndex, flipped });
    }
  }
  return moves;
}

export function canTsumeReversiSideMove(
  board: TsumeReversiBoard,
  side: TsumeReversiSide,
): boolean {
  return listTsumeReversiMoves(board, side).length > 0;
}

/** `move` は、同じ盤と色から `findTsumeReversiMove` か `listTsumeReversiMoves` で求めた手。 */
export function applyTsumeReversiMove(
  board: TsumeReversiBoard,
  side: TsumeReversiSide,
  { cellIndex, flipped }: TsumeReversiMove,
): TsumeReversiBoard {
  const opponent = getOpponentTsumeReversiSide(side);
  const own = uniteTsumeReversiCellSets(
    uniteTsumeReversiCellSets(board[side], cellSets[cellIndex]!),
    flipped,
  );
  const rest = subtractTsumeReversiCellSet(board[opponent], flipped);
  return side === "black"
    ? { black: own, white: rest }
    : { black: rest, white: own };
}

/** 打った後に打つ側。相手が打てなければ休みになって同じ側が続け、どちらも打てなければ null。 */
export function getNextTsumeReversiSide(
  board: TsumeReversiBoard,
  movedSide: TsumeReversiSide,
): TsumeReversiSide | null {
  const opponent = getOpponentTsumeReversiSide(movedSide);
  if (canTsumeReversiSideMove(board, opponent)) return opponent;
  return canTsumeReversiSideMove(board, movedSide) ? movedSide : null;
}

export function isTsumeReversiAllBlack({ white }: TsumeReversiBoard): boolean {
  return isEmptyTsumeReversiCellSet(white);
}
