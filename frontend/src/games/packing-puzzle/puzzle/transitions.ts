import type {
  PackingPuzzleBoard,
  PackingPuzzlePieceState,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { canPlacePackingPuzzlePiece } from "@/games/packing-puzzle/puzzle/rules";
import {
  countPackingPuzzleOrientations,
  type PackingPuzzleCell,
} from "@/games/packing-puzzle/puzzle/shape";

function changePiece(
  state: PackingPuzzleState,
  pieceIndex: number,
  pieceState: PackingPuzzlePieceState,
): PackingPuzzleState {
  return state.with(pieceIndex, pieceState);
}

function returnPackingPuzzlePiece(
  state: PackingPuzzleState,
  pieceIndex: number,
): PackingPuzzleState {
  const piece = state[pieceIndex];
  return piece === undefined || piece.position === null
    ? state
    : changePiece(state, pieceIndex, { ...piece, position: null });
}

/** 手元のピースは時計回りに90度回し、置いたピースは向きを変えずに手元へ戻す。 */
export function tapPackingPuzzlePiece(
  { pieces }: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
): PackingPuzzleState {
  const shape = pieces[pieceIndex];
  const piece = state[pieceIndex];
  if (shape === undefined || piece === undefined) {
    return state;
  }
  if (piece.position !== null) {
    return returnPackingPuzzlePiece(state, pieceIndex);
  }
  const rotation = (piece.rotation + 1) % countPackingPuzzleOrientations(shape);
  return rotation === piece.rotation
    ? state
    : changePiece(state, pieceIndex, { ...piece, rotation });
}

/** `position` が無いか、そこに置けなければ手元へ戻す。 */
export function dropPackingPuzzlePiece(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
  pieceIndex: number,
  position: PackingPuzzleCell | null,
): PackingPuzzleState {
  const piece = state[pieceIndex];
  if (piece === undefined) {
    return state;
  }
  if (
    position === null ||
    !canPlacePackingPuzzlePiece(board, state, pieceIndex, position)
  ) {
    return returnPackingPuzzlePiece(state, pieceIndex);
  }
  return piece.position?.row === position.row &&
    piece.position.column === position.column
    ? state
    : changePiece(state, pieceIndex, { ...piece, position });
}
