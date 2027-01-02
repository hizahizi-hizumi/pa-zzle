import {
  createRopeCurve,
  getDirection,
  getDistance,
  getHolePoints,
  getRopeCurvePoint,
  ROPE_UNTANGLE_ROPE_GAP,
  ROPE_UNTANGLE_ROPE_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

/** 上のロープの縁が、続けてこの長さだけ見えれば、どちらが上かを見分けられるとみなす。 */
const DISTINCT_EDGE_LENGTH = 4;
/** さらに上に重なるロープは、太さの半分と、下のロープを切る隙間の分を隠す。 */
const HIDDEN_BY_ROPE_DISTANCE =
  ROPE_UNTANGLE_ROPE_WIDTH / 2 + ROPE_UNTANGLE_ROPE_GAP;
const HIDDEN_BY_END_DISTANCE = 10;
/** 浅い角度で交わると、重なりの範囲と縁のずれが際限なく長くなるので、そこで切る。 */
const LONGEST_REACH = 40;

const CURVE_SEGMENT_COUNT = 80;
const EDGE_STEP_COUNT = 12;

type RopeLine = {
  ends: readonly [RopeUntanglePoint, RopeUntanglePoint];
  /** 曲線を細かく分けた折れ線。 */
  points: readonly RopeUntanglePoint[];
};

type Crossing = {
  point: RopeUntanglePoint;
  lowerDirection: RopeUntanglePoint;
  upperDirection: RopeUntanglePoint;
};

function createRopeLine(
  holePoints: readonly RopeUntanglePoint[],
  holes: readonly [number, number],
): RopeLine {
  const from = holePoints[Math.min(...holes)]!;
  const to = holePoints[Math.max(...holes)]!;
  const curve = createRopeCurve(from, to);
  return {
    ends: [from, to],
    points: Array.from({ length: CURVE_SEGMENT_COUNT + 1 }, (_, step) =>
      getRopeCurvePoint(curve, step / CURVE_SEGMENT_COUNT),
    ),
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

function findCrossing(lower: RopeLine, upper: RopeLine): Crossing | null {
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
        point: {
          x: from.x + (to.x - from.x) * share,
          y: from.y + (to.y - from.y) * share,
        },
        lowerDirection: getDirection(from, to),
        upperDirection: getDirection(otherFrom, otherTo),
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
  return points.slice(1).some((to, index) => {
    const from = points[index]!;
    const along = { x: to.x - from.x, y: to.y - from.y };
    const share = Math.min(
      1,
      Math.max(
        0,
        ((point.x - from.x) * along.x + (point.y - from.y) * along.y) /
          (along.x ** 2 + along.y ** 2),
      ),
    );
    return (
      getDistance(point, {
        x: from.x + along.x * share,
        y: from.y + along.y * share,
      }) <= distance
    );
  });
}

/** 上のロープの2本の縁のうち、下のロープの上を通る所が、`covering` に隠れずに続けて見える長さ。長いほうの縁で測る。 */
function measureVisibleEdge(
  { point, lowerDirection, upperDirection }: Crossing,
  covering: readonly RopeLine[],
): number {
  const sine = Math.abs(
    lowerDirection.x * upperDirection.y - lowerDirection.y * upperDirection.x,
  );
  const halfWidth = ROPE_UNTANGLE_ROPE_WIDTH / 2;
  const halfLength = Math.min(halfWidth / sine, LONGEST_REACH);
  const normal = { x: -upperDirection.y, y: upperDirection.x };
  // 斜めに交わると、下のロープの上を通る所は、左右の縁で前後にずれる。
  const slide = Math.max(
    -LONGEST_REACH,
    Math.min(
      LONGEST_REACH,
      (halfWidth *
        (lowerDirection.x * upperDirection.x +
          lowerDirection.y * upperDirection.y)) /
        (lowerDirection.x * normal.x + lowerDirection.y * normal.y),
    ),
  );
  const stepLength = (2 * halfLength) / EDGE_STEP_COUNT;
  let longest = 0;
  for (const side of [1, -1]) {
    let visibleStepCount = 0;
    for (let step = 0; step <= EDGE_STEP_COUNT; step += 1) {
      const along = -halfLength + stepLength * step + side * slide;
      const edgePoint = {
        x: point.x + normal.x * side * halfWidth + upperDirection.x * along,
        y: point.y + normal.y * side * halfWidth + upperDirection.y * along,
      };
      const isHidden = covering.some(
        (line) =>
          line.ends.some(
            (end) => getDistance(edgePoint, end) <= HIDDEN_BY_END_DISTANCE,
          ) || isNearLine(edgePoint, line, HIDDEN_BY_ROPE_DISTANCE),
      );
      visibleStepCount = isHidden ? 0 : visibleStepCount + 1;
      longest = Math.max(longest, (visibleStepCount - 1) * stepLength);
    }
  }
  return longest;
}

/** どの重なりも、どちらのロープが上かを見分けられるか。 */
export function hasDistinctCrossings({
  board: { holeCount },
  ropes,
}: RopeUntangleArrangement): boolean {
  const holePoints = getHolePoints(holeCount);
  const lines = ropes.map(({ holes }) => createRopeLine(holePoints, holes));
  return lines.every((lower, lowerIndex) =>
    lines.slice(lowerIndex + 1).every((upper, offset) => {
      const crossing = findCrossing(lower, upper);
      return (
        crossing === null ||
        measureVisibleEdge(crossing, lines.slice(lowerIndex + offset + 2)) >=
          DISTINCT_EDGE_LENGTH
      );
    }),
  );
}
