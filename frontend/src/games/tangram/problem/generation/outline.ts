import {
  ALL_SECTORS,
  type Direction,
  directionVectors,
  findDirection,
  HALF_TURN,
  listSectorRuns,
  type SectorRun,
  TOLERANCE,
  wrapDirection,
} from "@/games/tangram/problem/generation/eighth-turns";
import {
  type PackedPoint,
  packPoint,
  toDecimalPackedPoint,
  turnPackedPoint,
  unpackPoint,
} from "@/games/tangram/problem/generation/packed-point";
import { measureSideLength } from "@/games/tangram/problem/generation/piece-shapes";
import {
  getCoveredSectors,
  type PlacedPiece,
} from "@/games/tangram/problem/generation/placed-piece";
import { compareLengths } from "@/games/tangram/puzzle/exact-length";
import type {
  DecimalPoint,
  TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import { TANGRAM_SMALL_LEG } from "@/games/tangram/puzzle/pieces";

/** 輪郭の角。時計回りに並べ、`start` は次の角へ進む向き、`size` は内側の扇の数。 */
export type OutlineCorner = Readonly<{
  point: PackedPoint;
  start: Direction;
  size: number;
}>;

export type Outline = readonly OutlineCorner[];

function createOutline(points: readonly PackedPoint[]): Outline {
  const decimalPoints = points.map(toDecimalPackedPoint);
  const directions = decimalPoints.map((point, index) =>
    findDirection(point, decimalPoints[(index + 1) % points.length]!),
  );
  return points.map((point, index) => ({
    point,
    start: directions[index]!,
    size: wrapDirection(
      directions.at(index - 1)! + HALF_TURN - directions[index]!,
    ),
  }));
}

export function readOutline(polygon: TangramPolygon): Outline {
  return createOutline(polygon.map(packPoint));
}

export function toOutlinePolygon(outline: Outline): TangramPolygon {
  return outline.map(({ point }) => unpackPoint(point));
}

/** 左右を裏返してから、右に45度ずつ `turns` 回した輪郭。 */
export function turnOutline(
  outline: Outline,
  turns: number,
  flipped: boolean,
): Outline {
  const origin = outline[0]!.point;
  const points = outline.map(({ point }) =>
    turnPackedPoint(point - origin, turns, flipped),
  );
  return createOutline(flipped ? points.reverse() : points);
}

/** `TangramProblemIdentity` の `seed` の決まりにそろえる。 */
function normalizeOutline(outline: Outline): Outline {
  const polygon = toOutlinePolygon(outline);
  const left = polygon.map(({ x }) => x).toSorted(compareLengths)[0]!;
  const top = polygon.map(({ y }) => y).toSorted(compareLengths)[0]!;
  const shift = packPoint({ x: left, y: top });
  const first = polygon.reduce(
    (best, corner, index) =>
      (compareLengths(corner.y, polygon[best]!.y) ||
        compareLengths(corner.x, polygon[best]!.x)) < 0
        ? index
        : best,
    0,
  );
  const points = outline.map(({ point }) => point - shift);
  return createOutline([...points.slice(first), ...points.slice(0, first)]);
}

/** 輪郭の横と縦。いちばん小さい三角形の短い辺を 1 とする。 */
export function measureOutlineSize(outline: Outline): {
  width: number;
  height: number;
} {
  const points = outline.map(({ point }) => toDecimalPackedPoint(point));
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return {
    width: (Math.max(...xs) - Math.min(...xs)) / TANGRAM_SMALL_LEG,
    height: (Math.max(...ys) - Math.min(...ys)) / TANGRAM_SMALL_LEG,
  };
}

/** プレイ画面の影の場所の横と縦。影をどの向きで見せるかが変わるので、値を変えない。 */
const SCREEN_SIZE = { width: 8.6, height: 7.6 } as const;
const UPRIGHT_TURN_COUNT = 4;

/** 45度ずつの4つの向きのうち、プレイ画面に最も余裕をもって入る向き。同じなら、回す数の少ないほう。 */
export function uprightOutline(outline: Outline): Outline {
  const turned = Array.from({ length: UPRIGHT_TURN_COUNT }, (_, turns) => {
    const candidate = turnOutline(outline, turns, false);
    const { width, height } = measureOutlineSize(candidate);
    return {
      candidate,
      filledRatio: Number(
        Math.max(
          width / SCREEN_SIZE.width,
          height / SCREEN_SIZE.height,
        ).toFixed(6),
      ),
    };
  });
  const [roomiest] = turned.toSorted(
    (first, second) => first.filledRatio - second.filledRatio,
  );
  return normalizeOutline(roomiest!.candidate);
}

/** 輪郭のいちばん短い辺。いちばん小さい三角形の短い辺を 1 とする。 */
export function measureShortestEdge(outline: Outline): number {
  const points = outline.map(({ point }) => toDecimalPackedPoint(point));
  return (
    Math.min(
      ...points.map((point, index) => {
        const next = points[(index + 1) % points.length]!;
        return Math.hypot(next.x - point.x, next.y - point.y);
      }),
    ) / TANGRAM_SMALL_LEG
  );
}

/** 置いたピースを合わせた影の輪郭。穴か、点だけでつながるくびれがあれば `null`。 */
export function traceOutline(pieces: readonly PlacedPiece[]): Outline | null {
  const pointsByKey = new Map<PackedPoint, DecimalPoint>();
  for (const { points, decimalPoints } of pieces) {
    points.forEach((point, index) => {
      pointsByKey.set(point, decimalPoints[index]!);
    });
  }
  const runs = new Map<PackedPoint, SectorRun>();
  for (const [point, decimalPoint] of pointsByKey) {
    const covered = pieces.reduce(
      (mask, piece) => mask | getCoveredSectors(piece, point, decimalPoint),
      0,
    );
    if (covered === ALL_SECTORS) {
      continue;
    }
    const [run, ...others] = listSectorRuns(covered);
    if (run === undefined || others.length > 0) {
      return null;
    }
    runs.set(point, run);
  }

  const start = Math.min(...runs.keys());
  const corners: OutlineCorner[] = [];
  let current = start;
  let visitedCount = 0;
  do {
    const run = runs.get(current)!;
    visitedCount += 1;
    if (visitedCount > runs.size) {
      return null;
    }
    if (run.size !== HALF_TURN) {
      corners.push({ point: current, ...run });
    }
    current = findNextPoint(current, run.start, runs.keys(), pointsByKey);
  } while (current !== start);
  return visitedCount === runs.size ? corners : null;
}

/** `point` から向き `direction` へ進んで、最初に当たる点。 */
function findNextPoint(
  point: PackedPoint,
  direction: Direction,
  candidates: Iterable<PackedPoint>,
  decimalPoints: ReadonlyMap<PackedPoint, DecimalPoint>,
): PackedPoint {
  const from = decimalPoints.get(point)!;
  const vector = directionVectors[direction]!;
  let nearest = { point, distance: Number.POSITIVE_INFINITY };
  for (const candidate of candidates) {
    const { x, y } = decimalPoints.get(candidate)!;
    const [dx, dy] = [x - from.x, y - from.y];
    const distance = dx * vector.x + dy * vector.y;
    if (
      Math.abs(dx * vector.y - dy * vector.x) < TOLERANCE &&
      distance > TOLERANCE &&
      distance < nearest.distance
    ) {
      nearest = { point: candidate, distance };
    }
  }
  return nearest.point;
}

/** 回しても裏返しても同じ値になる、影の見分け方。辺の長さと角の大きさの並びで表す。 */
export function getOutlineShapeKey(outline: Outline): string {
  const { length } = outline;
  const corners = outline.map(({ point, start, size }, index) => {
    const difference = outline[(index + 1) % length]!.point - point;
    const side = measureSideLength(difference, start);
    return {
      size,
      side:
        side === null
          ? // 半端な長さは、向きを変えると差の表し方が変わるので、長さの値で見分ける。
            Math.hypot(
              ...Object.values(toDecimalPackedPoint(difference)),
            ).toFixed(4)
          : `${side.units}+${side.roots}r`,
    };
  });
  const forward = corners.map(({ size, side }) => `${size}:${side}`);
  const backward = corners.map(
    (_, index) => `${corners.at(-index)!.size}:${corners.at(-index - 1)!.side}`,
  );
  return [forward, backward]
    .flatMap((sequence) =>
      sequence.map((_, index) =>
        [...sequence.slice(index), ...sequence.slice(0, index)].join(" "),
      ),
    )
    .toSorted()[0]!;
}
