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

/** 今の向きのまま `position` へ置けるか。そのピースが今占めているマスは空いているとみなす。 */
export function canPlacePackingPuzzlePiece(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
  position: PackingPuzzleCell,
): boolean {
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
  ).every(
    (cell) =>
      isPackingPuzzleOpenCell(board.frame, cell) &&
      !occupied.has(getCellKey(cell)),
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
