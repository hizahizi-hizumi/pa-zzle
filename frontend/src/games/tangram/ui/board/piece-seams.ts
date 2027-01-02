import {
  type DecimalPoint,
  listPolygonEdges,
  type TangramPolygon,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";

/** 隣り合う2枚が分け合う縁。影の座標で表す。 */
export type PieceSeam = readonly [start: DecimalPoint, end: DecimalPoint];

const TOLERANCE = 1e-6;

/** 2本の縁が1本の線の上で重なる所。 */
function findSharedPart(
  [start, end]: PieceSeam,
  [otherStart, otherEnd]: PieceSeam,
): PieceSeam | null {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const along = {
    x: (end.x - start.x) / length,
    y: (end.y - start.y) / length,
  };
  const [first, second] = [otherStart, otherEnd].map(({ x, y }) => ({
    distance: (x - start.x) * along.x + (y - start.y) * along.y,
    offset: (x - start.x) * along.y - (y - start.y) * along.x,
  })) as [
    { distance: number; offset: number },
    { distance: number; offset: number },
  ];
  if (Math.max(Math.abs(first.offset), Math.abs(second.offset)) > TOLERANCE) {
    return null;
  }
  const from = Math.max(0, Math.min(first.distance, second.distance));
  const to = Math.min(length, Math.max(first.distance, second.distance));
  return to - from > TOLERANCE
    ? [
        { x: start.x + along.x * from, y: start.y + along.y * from },
        { x: start.x + along.x * to, y: start.y + along.y * to },
      ]
    : null;
}

/** 重なりの無いピースの、境目の線の全部。 */
export function listPieceSeams(
  polygons: readonly TangramPolygon[],
): PieceSeam[] {
  const edgesByPiece = polygons.map((polygon) =>
    listPolygonEdges(polygon).map(
      ([start, end]): PieceSeam => [toDecimalPoint(start), toDecimalPoint(end)],
    ),
  );
  return edgesByPiece.flatMap((edges, index) => {
    const others = edgesByPiece.slice(index + 1).flat();
    return edges.flatMap((edge) =>
      others
        .map((other) => findSharedPart(edge, other))
        .filter((seam) => seam !== null),
    );
  });
}
