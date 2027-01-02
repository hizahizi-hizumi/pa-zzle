export type RopeUntanglePoint = { x: number; y: number };

// 穴の位置と、ロープの曲線・太さ・切れ目は、問題の選別で上下を見分けにくい重なりを調べるときにも使うので、`ui/` に置かない。

/** 盤の座標の大きさ。幅 375px の画面で、盤に使える広さの画素と同じ数にする。 */
export const ROPE_UNTANGLE_BOARD_WIDTH = 343;
export const ROPE_UNTANGLE_BOARD_HEIGHT = 458;

export const ROPE_UNTANGLE_ROPE_WIDTH = 10;
/** 重なりで、下のロープを、上のロープの縁の手前で切る長さ。短いと等倍の画面で見えず、長いと、近い重なりで残る切れ端が短くなる。 */
export const ROPE_UNTANGLE_ROPE_GAP = 3;

/** 穴の中心から盤の縁まで。 */
const RING_INSET = 22;
/** ロープを盤の中心へ寄せる割合。まっすぐ引くと、ほかの穴に重なる。 */
const ROPE_PULL = 0.4;

const center: RopeUntanglePoint = {
  x: ROPE_UNTANGLE_BOARD_WIDTH / 2,
  y: ROPE_UNTANGLE_BOARD_HEIGHT / 2,
};
const ringRadius: RopeUntanglePoint = {
  x: center.x - RING_INSET,
  y: center.y - RING_INSET,
};

const RING_STEP_COUNT = 3600;

function getRingPoint(step: number): RopeUntanglePoint {
  const angle = (step / RING_STEP_COUNT) * Math.PI * 2 - Math.PI / 2;
  return {
    x: center.x + ringRadius.x * Math.cos(angle),
    y: center.y + ringRadius.y * Math.sin(angle),
  };
}

export function getDistance(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

// 楕円の弧の長さは式で求まらないので、細かい折れ線の長さで測り、縁に沿って等間隔に置く。
function locateHoles(holeCount: number): readonly RopeUntanglePoint[] {
  const points = Array.from({ length: RING_STEP_COUNT + 1 }, (_, step) =>
    getRingPoint(step),
  );
  const lengths = [0];
  for (const [step, point] of points.slice(1).entries()) {
    lengths.push(lengths[step]! + getDistance(points[step]!, point));
  }
  const ringLength = lengths.at(-1)!;
  return Array.from({ length: holeCount }, (_, hole) => {
    const target = (ringLength * (hole + 0.5)) / holeCount;
    const step = lengths.findIndex((length) => length >= target);
    const rest =
      (target - lengths[step - 1]!) / (lengths[step]! - lengths[step - 1]!);
    return getRingPoint(step - 1 + rest);
  });
}

const holePointsByCount = new Map<number, readonly RopeUntanglePoint[]>();

export function getHolePoints(holeCount: number): readonly RopeUntanglePoint[] {
  const known = holePointsByCount.get(holeCount);
  if (known !== undefined) {
    return known;
  }
  const points = locateHoles(holeCount);
  holePointsByCount.set(holeCount, points);
  return points;
}

/** 2つの端を結ぶ2次曲線の、中ほどを引き寄せる点。 */
export function getRopeControlPoint(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
): RopeUntanglePoint {
  function pull(middle: number, toward: number): number {
    return toward + (middle - toward) * (1 - ROPE_PULL);
  }
  return {
    x: pull((from.x + to.x) / 2, center.x),
    y: pull((from.y + to.y) / 2, center.y),
  };
}
