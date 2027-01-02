import {
  createRopeCurve,
  getDistance,
  getHolePoints,
  getRopeCurvePoint,
  ROPE_UNTANGLE_END_RADIUS,
  ROPE_UNTANGLE_ROPE_GAP,
  ROPE_UNTANGLE_ROPE_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

/** 下のロープが、上のロープの両わきで、少なくともこの長さだけ続けて見えれば、上下を見分けられるとみなす。短い切れ端は、どちらへ続くか読めない。 */
const DISTINCT_STRAND_LENGTH = ROPE_UNTANGLE_ROPE_WIDTH;
/** 上に重なるロープは、太さの半分と、下のロープを切る隙間の分を隠す。 */
const HIDDEN_BY_ROPE_DISTANCE =
  ROPE_UNTANGLE_ROPE_WIDTH / 2 + ROPE_UNTANGLE_ROPE_GAP;
/** 端の丸は、その半径を整数へ切り上げた範囲を隠すとみなす。 */
const HIDDEN_BY_END_DISTANCE = Math.ceil(ROPE_UNTANGLE_END_RADIUS);

const CURVE_SEGMENT_COUNT = 80;
/** 見える長さを測るときに、下のロープを分ける数。 */
const STRAND_STEP_COUNT = 240;

type RopeLine = {
  ends: readonly [RopeUntanglePoint, RopeUntanglePoint];
  /** 曲線を細かく分けた折れ線。 */
  points: readonly RopeUntanglePoint[];
  /** 見える長さを測る点。 */
  strandPoints: readonly RopeUntanglePoint[];
};

function createRopeLine(
  holePoints: readonly RopeUntanglePoint[],
  holes: readonly [number, number],
): RopeLine {
  const from = holePoints[Math.min(...holes)]!;
  const to = holePoints[Math.max(...holes)]!;
  const curve = createRopeCurve(from, to);
  function divide(count: number): RopeUntanglePoint[] {
    return Array.from({ length: count + 1 }, (_, step) =>
      getRopeCurvePoint(curve, step / count),
    );
  }
  return {
    ends: [from, to],
    points: divide(CURVE_SEGMENT_COUNT),
    strandPoints: divide(STRAND_STEP_COUNT),
  };
}

/** 点 `at` が、線分 `from`-`to` のどちら側に、どれだけ離れているか。 */
function getSide(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
  at: RopeUntanglePoint,
): number {
  return (to.x - from.x) * (at.y - from.y) - (to.y - from.y) * (at.x - from.x);
}

function findCrossing(
  lower: RopeLine,
  upper: RopeLine,
): RopeUntanglePoint | null {
  for (let step = 0; step < CURVE_SEGMENT_COUNT; step += 1) {
    const from = lower.points[step]!;
    const to = lower.points[step + 1]!;
    for (let other = 0; other < CURVE_SEGMENT_COUNT; other += 1) {
      const otherFrom = upper.points[other]!;
      const otherTo = upper.points[other + 1]!;
      const fromSide = getSide(otherFrom, otherTo, from);
      const toSide = getSide(otherFrom, otherTo, to);
      if (
        fromSide > 0 === toSide > 0 ||
        getSide(from, to, otherFrom) > 0 === getSide(from, to, otherTo) > 0
      ) {
        continue;
      }
      const share = fromSide / (fromSide - toSide);
      return {
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share,
      };
    }
  }
  return null;
}

function isNearLine(
  point: RopeUntanglePoint,
  { points }: RopeLine,
  distance: number,
): boolean {
  for (let step = 0; step < CURVE_SEGMENT_COUNT; step += 1) {
    const from = points[step]!;
    const to = points[step + 1]!;
    const alongX = to.x - from.x;
    const alongY = to.y - from.y;
    const share = Math.min(
      1,
      Math.max(
        0,
        ((point.x - from.x) * alongX + (point.y - from.y) * alongY) /
          (alongX ** 2 + alongY ** 2),
      ),
    );
    const awayX = point.x - from.x - alongX * share;
    const awayY = point.y - from.y - alongY * share;
    if (awayX ** 2 + awayY ** 2 <= distance ** 2) {
      return true;
    }
  }
  return false;
}

/**
 * 下のロープを、上のロープとの重なりから両側へたどり、次に隠れるまで続けて見える長さ。短いほうの側で測る。
 * 端まで隠れない側は、限りなく長く見えるとする。`covering` は、下のロープより上にあるロープの全部。
 */
function measureVisibleStrand(
  lower: RopeLine,
  upper: RopeLine,
  crossing: RopeUntanglePoint,
  covering: readonly RopeLine[],
): number {
  const { strandPoints } = lower;
  const distances = strandPoints.map((point) => getDistance(point, crossing));
  const middle = distances.indexOf(Math.min(...distances));
  function isOnStrand(step: number): boolean {
    return step > 0 && step < STRAND_STEP_COUNT;
  }
  return Math.min(
    ...[1, -1].map((side) => {
      let step = middle;
      while (
        isOnStrand(step) &&
        isNearLine(strandPoints[step]!, upper, HIDDEN_BY_ROPE_DISTANCE)
      ) {
        step += side;
      }
      let length = 0;
      while (isOnStrand(step)) {
        const point = strandPoints[step]!;
        const isHidden = covering.some(
          (line) =>
            line.ends.some(
              (end) => getDistance(point, end) <= HIDDEN_BY_END_DISTANCE,
            ) || isNearLine(point, line, HIDDEN_BY_ROPE_DISTANCE),
        );
        if (isHidden) {
          return length;
        }
        length += getDistance(point, strandPoints[step + side]!);
        step += side;
      }
      return Number.POSITIVE_INFINITY;
    }),
  );
}

/** どの重なりも、どちらのロープが上かを見分けられるか。 */
export function hasDistinctCrossings({
  board: { holeCount },
  ropes,
}: RopeUntangleArrangement): boolean {
  const holePoints = getHolePoints(holeCount);
  const lines = ropes.map(({ holes }) => createRopeLine(holePoints, holes));
  return lines.every((lower, index) => {
    const covering = lines.slice(index + 1);
    return covering.every((upper) => {
      const crossing = findCrossing(lower, upper);
      return (
        crossing === null ||
        measureVisibleStrand(lower, upper, crossing, covering) >=
          DISTINCT_STRAND_LENGTH
      );
    });
  });
}
