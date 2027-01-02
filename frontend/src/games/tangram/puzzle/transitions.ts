import type {
  TangramBoard,
  TangramPieceState,
  TangramState,
} from "@/games/tangram/puzzle/board";
import {
  type DecimalPoint,
  isSamePoint,
} from "@/games/tangram/puzzle/geometry";
import { findTangramLanding } from "@/games/tangram/puzzle/landing";
import {
  flipTangramOrientation,
  isTangramPieceFlippable,
  tangramPieces,
  turnTangramOrientation,
} from "@/games/tangram/puzzle/pieces";

function changePiece(
  state: TangramState,
  pieceIndex: number,
  change: Partial<TangramPieceState>,
): TangramState {
  return state.with(pieceIndex, { ...state[pieceIndex]!, ...change });
}

function returnTangramPiece(
  state: TangramState,
  pieceIndex: number,
): TangramState {
  return state[pieceIndex]!.position === null
    ? state
    : changePiece(state, pieceIndex, { position: null });
}

/** 手元のピースは右に45度回し、置いたピースは向きを変えずに手元へ戻す。 */
export function tapTangramPiece(
  state: TangramState,
  pieceIndex: number,
): TangramState {
  const piece = state[pieceIndex];
  const kind = tangramPieces[pieceIndex];
  if (piece === undefined || kind === undefined) {
    return state;
  }
  return piece.position === null
    ? changePiece(state, pieceIndex, turnTangramOrientation(kind, piece))
    : returnTangramPiece(state, pieceIndex);
}

/** 見えている形を左右に裏返す。影の上にあれば手元へ戻して裏返す。裏返すと形が変わるピースだけに働く。 */
export function flipTangramPiece(
  state: TangramState,
  pieceIndex: number,
): TangramState {
  const piece = state[pieceIndex];
  const kind = tangramPieces[pieceIndex];
  return piece === undefined ||
    kind === undefined ||
    !isTangramPieceFlippable(kind)
    ? state
    : changePiece(state, pieceIndex, {
        ...flipTangramOrientation(kind, piece),
        position: null,
      });
}

/** ピースの中心を `center` に合わせて離す。`center` が無いか、落ち着く所が無ければ手元へ戻す。 */
export function dropTangramPiece(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint | null,
): TangramState {
  const piece = state[pieceIndex];
  if (piece === undefined) {
    return state;
  }
  const landing =
    center === null
      ? null
      : findTangramLanding(board, state, pieceIndex, center);
  if (landing === null) {
    return returnTangramPiece(state, pieceIndex);
  }
  return piece.position !== null && isSamePoint(piece.position, landing)
    ? state
    : changePiece(state, pieceIndex, { position: landing });
}
