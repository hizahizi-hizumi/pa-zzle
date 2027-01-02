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

/** 影へ置こうとしたとみなせるだけ、影に掛かっているか。 */
export function isTangramPieceAimedAtSilhouette(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): boolean {
  const { pieceArea, outsideArea } = measureTangramCoverage(
    board,
    state,
    pieceIndex,
    center,
  );
  return outsideArea * 2 <= pieceArea;
}
