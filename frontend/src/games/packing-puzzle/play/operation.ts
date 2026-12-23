import type {
  PackingPuzzleBoard,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  canPlacePackingPuzzlePiece,
  isPackingPuzzlePieceOverFrame,
} from "@/games/packing-puzzle/puzzle/rules";
import {
  countPackingPuzzleOrientations,
  type PackingPuzzleCell,
} from "@/games/packing-puzzle/puzzle/shape";

export type PackingPuzzleAction =
  | { type: "tap"; pieceIndex: number }
  /** `position` が `null` なら、手元で離した。 */
  | { type: "drop"; pieceIndex: number; position: PackingPuzzleCell | null };

/** `reshaped` は、回して形が変わったか。正方形のピースは、回しても形が変わらない。 */
type PackingPuzzleOperationDetail =
  | { type: "turned"; pieceIndex: number; reshaped: boolean }
  | { type: "placed"; pieceIndex: number }
  | { type: "returned"; pieceIndex: number }
  | { type: "rejected"; pieceIndex: number; position: PackingPuzzleCell };

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type PackingPuzzleOperation = PackingPuzzleOperationDetail & {
  id: number;
};

/** 操作を知らせる種類。同じ所へ置き直すのと、手元のピースを置かずに手元へ戻すのは、やめただけなので知らせない。 */
export function describePackingPuzzleOperation(
  board: PackingPuzzleBoard,
  state: PackingPuzzleState,
  action: PackingPuzzleAction,
): PackingPuzzleOperationDetail | null {
  const { pieceIndex } = action;
  const shape = board.pieces[pieceIndex];
  const piece = state[pieceIndex];
  if (shape === undefined || piece === undefined) {
    return null;
  }
  if (action.type === "tap") {
    return piece.position === null
      ? {
          type: "turned",
          pieceIndex,
          reshaped: countPackingPuzzleOrientations(shape) > 1,
        }
      : { type: "returned", pieceIndex };
  }

  const { position } = action;
  const returned =
    piece.position === null
      ? null
      : ({ type: "returned", pieceIndex } as const);
  if (position === null) {
    return returned;
  }
  if (canPlacePackingPuzzlePiece(board, state, pieceIndex, position)) {
    return piece.position?.row === position.row &&
      piece.position.column === position.column
      ? null
      : { type: "placed", pieceIndex };
  }
  return isPackingPuzzlePieceOverFrame(board, state, pieceIndex, position)
    ? { type: "rejected", pieceIndex, position }
    : returned;
}
