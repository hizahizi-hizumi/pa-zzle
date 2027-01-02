import {
  getTangramPieceShape,
  listOtherPlacedTangramPolygons,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  type DecimalPoint,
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

/** 今の向きのピースの中心を `center` に合わせたときの面積。置けるかどうかは、小数の誤差の無い `canPlaceTangramPiece` で決める。 */
export function measureTangramCoverage(
  { outline }: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): TangramCoverage {
  const shape = getTangramPieceShape(state, pieceIndex);
  const shapeCenter = getTangramPolygonCenter(shape);
  const polygon = shape.map(toDecimalPoint).map(({ x, y }) => ({
    x: x - shapeCenter.x + center.x,
    y: y - shapeCenter.y + center.y,
  }));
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

/** ピースの中心を `center` に合わせて離したとき、置くのを妨げる物。置けるときと、半分より多くが影の外にあって、影へ置こうとしたとみなせないときは `null`。 */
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
    outsideArea * 2 > pieceArea ||
    findTangramLanding(board, state, pieceIndex, center) !== null
  ) {
    return null;
  }
  if (Math.max(outsideArea, overlappedArea) < pieceArea * IGNORED_AREA_RATIO) {
    return "no-corner";
  }
  return outsideArea >= overlappedArea ? "outside" : "piece";
}
