import {
  getTangramPieceShape,
  listOtherPlacedTangramPolygons,
  placeTangramShape,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  doConvexPolygonsOverlap,
  isConvexPolygonInside,
  type TangramPoint,
} from "@/games/tangram/puzzle/geometry";

/** 今の向きのまま、影からはみ出さず、ほかのピースに重ならずに `position` へ置けるか。 */
export function canPlaceTangramPiece(
  { outline }: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  position: TangramPoint,
): boolean {
  const polygon = placeTangramShape(
    getTangramPieceShape(state, pieceIndex),
    position,
  );
  return (
    isConvexPolygonInside(polygon, outline) &&
    !listOtherPlacedTangramPolygons(state, pieceIndex).some((other) =>
      doConvexPolygonsOverlap(polygon, other),
    )
  );
}

/** 7枚の面積の和は影の面積と同じなので、全部が重ならずに影へ入れば、影は残らず埋まっている。 */
export function isTangramSolved(
  board: TangramBoard,
  state: TangramState,
): boolean {
  return state.every(
    ({ position }, pieceIndex) =>
      position !== null &&
      canPlaceTangramPiece(board, state, pieceIndex, position),
  );
}
