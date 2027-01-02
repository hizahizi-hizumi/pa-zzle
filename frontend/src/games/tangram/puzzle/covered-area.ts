import {
  getPlacedTangramPolygon,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  type DecimalPoint,
  listPolygonEdges,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import { findTangramLanding } from "@/games/tangram/puzzle/landing";
import {
  createPolygonAt,
  type DecimalPolygon,
  measureOverlap,
  measureTangramCoverage,
} from "@/games/tangram/puzzle/piece-coverage";

/** 影へ置こうとして置けなかった理由。影からのはみ出しと、ほかのピースとの重なり。 */
export type TangramObstacle = "outside" | "piece";

/** 影の外にある面積がピースのこの割合を超えたら、影へ置こうとしたとみなさない。 */
const WITHDRAWN_AREA_RATIO = 0.75;

/** ピースの中心を `center` に合わせて離したとき、置くのを妨げる物。置けるときと、影へ置こうとしたとみなせないときは `null`。 */
export function findTangramObstacle(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): TangramObstacle | null {
  const { pieceArea, outsideArea, overlappedArea } = measureTangramCoverage(
    board,
    state,
    pieceIndex,
    center,
  );
  if (
    outsideArea > pieceArea * WITHDRAWN_AREA_RATIO ||
    findTangramLanding(board, state, pieceIndex, center) !== null
  ) {
    return null;
  }
  return outsideArea >= overlappedArea ? "outside" : "piece";
}

export type DecimalEdge = readonly [start: DecimalPoint, end: DecimalPoint];

/** これより短い線は、縁に触れているだけとみなす。 */
const SHORTEST_BLOCKING_EDGE = 0.02;

/** 線のうち、へこみの無い多角形の中を通る所。縁に沿うだけの線は `null`。 */
function clipEdge(
  [start, end]: DecimalEdge,
  convex: DecimalPolygon,
): DecimalEdge | null {
  let [from, to] = [0, 1];
  for (const [index, corner] of convex.entries()) {
    const next = convex[(index + 1) % convex.length]!;
    const [x, y] = [next.x - corner.x, next.y - corner.y];
    const length = Math.hypot(x, y);
    const [startDepth, endDepth] = [start, end].map(
      (point) =>
        (x * (point.y - corner.y) - y * (point.x - corner.x)) / length -
        SHORTEST_BLOCKING_EDGE / 2,
    ) as [number, number];
    if (startDepth < 0 && endDepth < 0) {
      return null;
    }
    const crossing = startDepth / (startDepth - endDepth);
    if (startDepth < 0) from = Math.max(from, crossing);
    if (endDepth < 0) to = Math.min(to, crossing);
  }
  function getPointAt(ratio: number): DecimalPoint {
    return {
      x: start.x + (end.x - start.x) * ratio,
      y: start.y + (end.y - start.y) * ratio,
    };
  }
  const clipped = [getPointAt(from), getPointAt(to)] as const;
  return from < to &&
    Math.hypot(clipped[1].x - clipped[0].x, clipped[1].y - clipped[0].y) >
      SHORTEST_BLOCKING_EDGE
    ? clipped
    : null;
}

/** `silhouetteEdges` は、ピースの中を通る影の輪郭。`pieceIndexes` は、重なった置いてあるピース。 */
export type TangramBlockers = {
  silhouetteEdges: readonly DecimalEdge[];
  pieceIndexes: readonly number[];
};

/** はみ出しと重なりの面積のうち、いちばん広いもののこの割合に満たないものは、指のずれで触れただけとみなす。 */
const IGNORED_BLOCK_RATIO = 0.2;

/** ピースの中心を `center` に合わせたとき、置くのを妨げている物。 */
export function findTangramBlockers(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): TangramBlockers {
  const polygon = createPolygonAt(state, pieceIndex, center);
  const { outsideArea } = measureTangramCoverage(
    board,
    state,
    pieceIndex,
    center,
  );
  const overlaps = [...state.keys()].flatMap((otherIndex) => {
    const other =
      otherIndex === pieceIndex
        ? null
        : getPlacedTangramPolygon(state, otherIndex);
    return other === null
      ? []
      : [
          {
            otherIndex,
            area: measureOverlap(other.map(toDecimalPoint), polygon),
          },
        ];
  });
  const smallestArea =
    Math.max(outsideArea, ...overlaps.map(({ area }) => area)) *
    IGNORED_BLOCK_RATIO;
  return {
    silhouetteEdges:
      outsideArea < smallestArea
        ? []
        : listPolygonEdges(board.outline)
            .map(([start, end]) =>
              clipEdge([toDecimalPoint(start), toDecimalPoint(end)], polygon),
            )
            .filter((edge) => edge !== null),
    pieceIndexes: overlaps
      .filter(({ area }) => area > 0 && area >= smallestArea)
      .map(({ otherIndex }) => otherIndex),
  };
}
