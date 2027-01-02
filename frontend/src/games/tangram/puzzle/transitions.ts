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
function tapTangramPiece(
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
function flipTangramPiece(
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

/** ピースの中心を `center` に合わせて離す。落ち着く所が無ければ手元へ戻す。 */
function dropTangramPiece(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): TangramState {
  const piece = state[pieceIndex];
  if (piece === undefined) {
    return state;
  }
  const landing = findTangramLanding(board, state, pieceIndex, center);
  if (landing === null) {
    return returnTangramPiece(state, pieceIndex);
  }
  return piece.position !== null && isSamePoint(piece.position, landing)
    ? state
    : changePiece(state, pieceIndex, { position: landing });
}

export type TangramAction =
  | { type: "tap"; pieceIndex: number }
  | { type: "flip"; pieceIndex: number }
  /** `center` は離したピースの中心。 */
  | { type: "drop"; pieceIndex: number; center: DecimalPoint };

/** 盤面を変えない操作では、渡した状態をそのまま返す。 */
export function performTangramAction(
  board: TangramBoard,
  state: TangramState,
  action: TangramAction,
): TangramState {
  switch (action.type) {
    case "tap":
      return tapTangramPiece(state, action.pieceIndex);
    case "flip":
      return flipTangramPiece(state, action.pieceIndex);
    case "drop":
      return dropTangramPiece(board, state, action.pieceIndex, action.center);
  }
}
