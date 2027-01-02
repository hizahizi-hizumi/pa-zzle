import {
  getTangramPieceShape,
  listOtherPlacedTangramPolygons,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  type DecimalPoint,
  listPolygonEdges,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import { findTangramLanding } from "@/games/tangram/puzzle/landing";
import { getTangramPolygonCenter } from "@/games/tangram/puzzle/pieces";

type DecimalPolygon = readonly DecimalPoint[];

function getArea(polygon: DecimalPolygon): number {
  return (
    polygon.reduce((sum, { x, y }, index) => {
      const next = polygon[(index + 1) % polygon.length]!;
      return sum + x * next.y - next.x * y;
    }, 0) / 2
  );
}

/** `convex` はへこみの無い多角形。`polygon` はへこんでいてもよく、面積に響かない行き来の線が残ることがある。 */
function clipPolygon(
  polygon: DecimalPolygon,
  convex: DecimalPolygon,
): DecimalPolygon {
  return convex.reduce<DecimalPolygon>((clipped, start, index) => {
    const end = convex[(index + 1) % convex.length]!;
    function getInnerDistance({ x, y }: DecimalPoint): number {
      return (
        (end.x - start.x) * (y - start.y) - (end.y - start.y) * (x - start.x)
      );
    }
    return clipped.flatMap((point, pointIndex) => {
      const next = clipped[(pointIndex + 1) % clipped.length]!;
      const distance = getInnerDistance(point);
      const nextDistance = getInnerDistance(next);
      const kept = distance >= 0 ? [point] : [];
      if (distance * nextDistance >= 0) {
        return kept;
      }
      const ratio = distance / (distance - nextDistance);
      return [
        ...kept,
        {
          x: point.x + (next.x - point.x) * ratio,
          y: point.y + (next.y - point.y) * ratio,
        },
      ];
    });
  }, polygon);
}

function measureOverlap(
  polygon: DecimalPolygon,
  convex: DecimalPolygon,
): number {
  return getArea(clipPolygon(polygon, convex));
}

type TangramCoverage = {
  pieceArea: number;
  /** 影からはみ出す面積。 */
  outsideArea: number;
  /** 置いてあるほかのピースに重なる面積。 */
  overlappedArea: number;
};

function createPolygonAt(
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): DecimalPolygon {
  const shape = getTangramPieceShape(state, pieceIndex);
  const shapeCenter = getTangramPolygonCenter(shape);
  return shape.map(toDecimalPoint).map(({ x, y }) => ({
    x: x - shapeCenter.x + center.x,
    y: y - shapeCenter.y + center.y,
  }));
}

/** 今の向きのピースの中心を `center` に合わせたときの面積。置けるかどうかは、小数の誤差の無い `canPlaceTangramPiece` で決める。 */
export function measureTangramCoverage(
  { outline }: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): TangramCoverage {
  const polygon = createPolygonAt(state, pieceIndex, center);
  const pieceArea = getArea(polygon);
  return {
    pieceArea,
    outsideArea:
      pieceArea - measureOverlap(outline.map(toDecimalPoint), polygon),
    overlappedArea: listOtherPlacedTangramPolygons(state, pieceIndex).reduce(
      (sum, other) => sum + measureOverlap(other.map(toDecimalPoint), polygon),
      0,
    ),
  };
}

/** 影へ置こうとして置けなかった理由。影からのはみ出し・ほかのピースとの重なり・合わせられる角が近くに無いこと。 */
export type TangramObstacle = "outside" | "piece" | "no-corner";

/** はみ出しも重なりも、ピースの面積のこの割合に満たなければ、置くのを妨げた理由とみなさない。 */
const IGNORED_AREA_RATIO = 0.05;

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
  if (Math.max(outsideArea, overlappedArea) < pieceArea * IGNORED_AREA_RATIO) {
    return "no-corner";
  }
  return outsideArea >= overlappedArea ? "outside" : "piece";
}

type DecimalEdge = readonly [start: DecimalPoint, end: DecimalPoint];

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

/** ピースの中心を `center` に合わせたとき、ピースの中を通る、影の輪郭と置いてあるほかのピースの縁。 */
export function listTangramBlockingEdges(
  { outline }: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): DecimalEdge[] {
  const polygon = createPolygonAt(state, pieceIndex, center);
  return [outline, ...listOtherPlacedTangramPolygons(state, pieceIndex)]
    .flatMap(listPolygonEdges)
    .flatMap(([start, end]) => {
      const clipped = clipEdge(
        [toDecimalPoint(start), toDecimalPoint(end)],
        polygon,
      );
      return clipped === null ? [] : [clipped];
    });
}
