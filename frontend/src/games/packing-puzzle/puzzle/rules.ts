import {
  isPackingPuzzleOpenCell,
  type PackingPuzzleBoard,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  type PackingPuzzleCell,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

export function getPackingPuzzlePieceShape(
  { pieces }: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
): PackingPuzzleShape {
  const shape = pieces[pieceIndex];
  const pieceState = state[pieceIndex];
  if (shape === undefined || pieceState === undefined) {
    throw new RangeError(`Packing puzzle has no piece ${pieceIndex}`);
  }
  return rotatePackingPuzzleShape(shape, pieceState.rotation);
}

export function listPackingPuzzleCoveredCells(
  shape: PackingPuzzleShape,
  position: PackingPuzzleCell,
): PackingPuzzleCell[] {
  return shape.cells.map(({ row, column }) => ({
    row: position.row + row,
    column: position.column + column,
  }));
}

function getCellKey({ row, column }: PackingPuzzleCell): string {
  return `${row},${column}`;
}

function listPlacedCells(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
): PackingPuzzleCell[] {
  const position = state[pieceIndex]?.position ?? null;
  return position === null
    ? []
    : listPackingPuzzleCoveredCells(
        getPackingPuzzlePieceShape(board, state, pieceIndex),
        position,
      );
}

/** 今の向きのまま `position` へ置くのを妨げるマス。枠の外・欠けと穴・ほかのピースに掛かるマスで、そのピースが今占めているマスは空いているとみなす。 */
export function listPackingPuzzleBlockedCells(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
  position: PackingPuzzleCell,
): PackingPuzzleCell[] {
  const occupied = new Set(
    state.flatMap((_, otherIndex) =>
      otherIndex === pieceIndex
        ? []
        : listPlacedCells(board, state, otherIndex).map(getCellKey),
    ),
  );
  return listPackingPuzzleCoveredCells(
    getPackingPuzzlePieceShape(board, state, pieceIndex),
    position,
  ).filter(
    (cell) =>
      !isPackingPuzzleOpenCell(board.frame, cell) ||
      occupied.has(getCellKey(cell)),
  );
}

export function canPlacePackingPuzzlePiece(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
  position: PackingPuzzleCell,
): boolean {
  return (
    listPackingPuzzleBlockedCells(board, state, pieceIndex, position).length ===
    0
  );
}

/** 枠の四角に1マスでも掛かるか。欠けと穴のマスも枠に掛かるとみなす。 */
export function isPackingPuzzlePieceOverFrame(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
  position: PackingPuzzleCell,
): boolean {
  const { rowCount, columnCount } = board.frame;
  return listPackingPuzzleCoveredCells(
    getPackingPuzzlePieceShape(board, state, pieceIndex),
    position,
  ).some(
    ({ row, column }) =>
      row >= 0 && row < rowCount && column >= 0 && column < columnCount,
  );
}

export function isPackingPuzzleSolved(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
): boolean {
  return state.every(
    ({ position }, pieceIndex) =>
      position !== null &&
      canPlacePackingPuzzlePiece(board, state, pieceIndex, position),
  );
}
