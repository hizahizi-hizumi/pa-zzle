import {
  getCellCenter,
  liveLoop,
} from "@/games/make-24/ui/worlds/world-c/board-layout";
import type { Point } from "@/games/make-24/ui/worlds/world-c/hand-strokes";
import type {
  CalculationTree,
  UsedNumber,
} from "@/games/make-24/ui/worlds/world-c/tree-types";

/** 記号の真ん中から、ほかの物の縁まで空ける長さ。 */
const CLEARANCE = 3.1;
const ASIDE = 3.7;
const DISTANCES = [4, 5.5, 7, 9, 11, 13, 16] as const;

export function getDistance(from: Point, to: Point): number {
  return Math.hypot(from.x - to.x, from.y - to.y);
}

export function getDistanceToNumber(point: Point, number: UsedNumber): number {
  return Math.hypot(
    Math.max(0, Math.abs(point.x - number.center.x) - number.half.x),
    Math.max(0, Math.abs(point.y - number.center.y) - number.half.y),
  );
}

function getDistanceToLoop(point: Point, cell: number): number {
  const center = getCellCenter(cell);
  const reach = Math.hypot(
    (point.x - center.x) / (liveLoop.halfWidth + 1.4),
    (point.y - center.y) / (liveLoop.halfHeight + 1.2),
  );
  return (reach - 1) * liveLoop.halfHeight;
}

/** 記号を、先に選んだ数のすぐ横の、線・数・囲み・ほかの記号に重ならない所へ置く。 */
export function placeSigns(
  trees: readonly CalculationTree[],
  liveCells: readonly number[],
): void {
  const lines = trees.flatMap((tree) => tree.lines);
  const numbers = trees.flatMap((tree) => tree.numbers);
  const placed: Point[] = [];
  const measureRoom = (point: Point) =>
    Math.min(
      ...lines.flatMap(({ samples }) =>
        samples.map((sample) => getDistance(point, sample)),
      ),
      ...numbers.map((number) => getDistanceToNumber(point, number)),
      ...liveCells.map((cell) => getDistanceToLoop(point, cell)),
      ...placed.map((other) => getDistance(point, other) - 2.6),
    );
  for (const { sign, samples } of lines) {
    if (!sign) {
      continue;
    }
    const candidates = DISTANCES.flatMap((distance) =>
      getPointsBeside(samples, distance),
    );
    let best = candidates[0] ?? sign.center;
    let bestRoom = Number.NEGATIVE_INFINITY;
    for (const candidate of candidates) {
      const room = Math.min(measureRoom(candidate), CLEARANCE);
      if (room > bestRoom + 0.05) {
        best = candidate;
        bestRoom = room;
      }
    }
    sign.center = best;
    placed.push(best);
  }
}

/** 線の書き始めから `distance` 進んだ所の両脇。上と、盤面の真ん中に近い側を先にする。 */
function getPointsBeside(samples: readonly Point[], distance: number): Point[] {
  let walked = 0;
  for (let index = 1; index < samples.length; index += 1) {
    const from = samples[index - 1] as Point;
    const to = samples[index] as Point;
    const length = getDistance(from, to);
    walked += length;
    if (walked >= distance && length > 0) {
      const across = {
        x: (from.y - to.y) / length,
        y: (to.x - from.x) / length,
      };
      return [1, -1]
        .map((side) => ({
          x: to.x + across.x * side * ASIDE,
          y: to.y + across.y * side * ASIDE,
        }))
        .sort((one, other) => rankSide(one) - rankSide(other));
    }
  }
  return [];
}

function rankSide({ x, y }: Point): number {
  return y * 2 + Math.abs(x - 50);
}
