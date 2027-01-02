import type { BoardPoint } from "@/games/tangram/ui/board/board-geometry";

/** ピースごとの、光る順番。最後に置いたピースから始め、そこから近いピースほど先にする。 */
export function getClearLightOrders(
  centers: readonly BoardPoint[],
  lastPlacedIndex: number,
): number[] {
  const origin = centers[lastPlacedIndex]!;
  const nearestFirst = centers
    .map(({ x, y }, pieceIndex) => ({
      pieceIndex,
      distance: Math.hypot(x - origin.x, y - origin.y),
    }))
    .toSorted((first, second) => first.distance - second.distance)
    .map(({ pieceIndex }) => pieceIndex);
  return centers.map((_, pieceIndex) => nearestFirst.indexOf(pieceIndex));
}
