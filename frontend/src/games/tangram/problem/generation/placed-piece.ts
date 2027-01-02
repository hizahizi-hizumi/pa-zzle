import {
  ALL_SECTORS,
  createSectorMask,
  type Direction,
  directionVectors,
  HALF_TURN,
  moveSpans,
  type SectorMask,
  type Spans,
  TOLERANCE,
  wrapDirection,
} from "@/games/tangram/problem/generation/eighth-turns";
import {
  type PackedPoint,
  toDecimalPackedPoint,
} from "@/games/tangram/problem/generation/packed-point";
import { pieceShapes } from "@/games/tangram/problem/generation/piece-shapes";
import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";
import { TANGRAM_SMALL_LEG } from "@/games/tangram/puzzle/pieces";

/** 影の座標に置いたピース。`origin` は先頭の角の位置。 */
export type PlacedPiece = Readonly<{
  shape: number;
  kind: number;
  sideFamily: number;
  origin: PackedPoint;
  points: readonly PackedPoint[];
  decimalPoints: readonly DecimalPoint[];
  spans: Spans;
}>;

export function getPlacedSpans(shape: number, origin: PackedPoint): Spans {
  return moveSpans(pieceShapes[shape]!.spans, toDecimalPackedPoint(origin));
}

export function createPlacedPiece(
  shape: number,
  origin: PackedPoint,
): PlacedPiece {
  const { kind, sideFamily, offsets } = pieceShapes[shape]!;
  const points = offsets.map((offset) => origin + offset);
  return {
    shape,
    kind,
    sideFamily,
    origin,
    points,
    decimalPoints: points.map(toDecimalPackedPoint),
    spans: getPlacedSpans(shape, origin),
  };
}

/** 点のまわりの扇のうち、ピースが覆う所。 */
export function getCoveredSectors(
  piece: PlacedPiece,
  point: PackedPoint,
  { x, y }: DecimalPoint,
): SectorMask {
  const { corners } = pieceShapes[piece.shape]!;
  const cornerIndex = piece.points.indexOf(point);
  if (cornerIndex >= 0) {
    return corners[cornerIndex]!.cover;
  }
  const { spans, decimalPoints } = piece;
  if (
    x < spans[0]! - TOLERANCE ||
    x > spans[1]! + TOLERANCE ||
    y < spans[2]! - TOLERANCE ||
    y > spans[3]! + TOLERANCE
  ) {
    return 0;
  }
  let side: Direction | null = null;
  for (let index = 0; index < decimalPoints.length; index += 1) {
    const start = decimalPoints[index]!;
    const end = decimalPoints[(index + 1) % decimalPoints.length]!;
    const depth =
      (end.x - start.x) * (y - start.y) - (end.y - start.y) * (x - start.x);
    if (depth < -TOLERANCE) {
      return 0;
    }
    if (depth < TOLERANCE) {
      side = corners[index]!.start;
    }
  }
  return side === null ? ALL_SECTORS : createSectorMask(side, HALF_TURN);
}

/** 同じ向き `direction` を向く2つの辺が、1本の線の上で重なる長さ。いちばん小さい三角形の短い辺を 1 とする。 */
function measureSharedSide(
  [firstStart, firstEnd]: readonly [DecimalPoint, DecimalPoint],
  [secondStart, secondEnd]: readonly [DecimalPoint, DecimalPoint],
  direction: Direction,
): number {
  const { x, y } = directionVectors[direction]!;
  if (
    Math.abs(
      (secondStart.x - firstStart.x) * y - (secondStart.y - firstStart.y) * x,
    ) > TOLERANCE
  ) {
    return 0;
  }
  function getAlong(point: DecimalPoint): number {
    return point.x * x + point.y * y;
  }
  return (
    Math.max(
      0,
      Math.min(getAlong(firstEnd), getAlong(secondEnd)) -
        Math.max(getAlong(firstStart), getAlong(secondStart)),
    ) / TANGRAM_SMALL_LEG
  );
}

/** 接している辺の長さの和。いちばん小さい三角形の短い辺を 1 とする。 */
export function measureContact(
  first: PlacedPiece,
  second: PlacedPiece,
): number {
  for (let index = 0; index < 8; index += 2) {
    if (
      first.spans[index + 1]! <= second.spans[index]! - TOLERANCE ||
      second.spans[index + 1]! <= first.spans[index]! - TOLERANCE
    ) {
      return 0;
    }
  }
  const firstCorners = pieceShapes[first.shape]!.corners;
  const secondCorners = pieceShapes[second.shape]!.corners;
  let contact = 0;
  firstCorners.forEach(({ start: direction }, firstIndex) => {
    secondCorners.forEach(({ start: otherDirection }, secondIndex) => {
      if (otherDirection === wrapDirection(direction + HALF_TURN)) {
        contact += measureSharedSide(
          [
            first.decimalPoints[firstIndex]!,
            first.decimalPoints[(firstIndex + 1) % firstCorners.length]!,
          ],
          [
            second.decimalPoints[(secondIndex + 1) % secondCorners.length]!,
            second.decimalPoints[secondIndex]!,
          ],
          direction,
        );
      }
    });
  });
  return contact;
}
