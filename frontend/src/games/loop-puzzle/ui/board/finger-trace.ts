import {
  getLoopPuzzleNeighborDot,
  type LoopPuzzleDirection,
  type LoopPuzzleGrid,
} from "@/games/loop-puzzle/puzzle/grid";
import {
  type BoardPoint,
  clampToDots,
  findNearestDot,
  getDotPoint,
} from "@/games/loop-puzzle/ui/board/board-geometry";

/** 今の点から縦横の大きい方へ、点の間隔のこの割合を超えて進んだら、隣の点まで引く。 */
export const TRACE_ADVANCE = 0.65;

/** 指を離したときは、この割合を超えて進んでいれば引く。半分より小さくすると、隣り合う2点の間を行き来し続ける。 */
export const TRACE_RELEASE_ADVANCE = 0.5;

/** 押した所からこの長さだけ動くまでは、押している途中の指のずれとみなす。 */
export const TRACE_START_DISTANCE_PX = 16;

/**
 * 隣の点に届かずに離しても、これだけ動いていれば、押したのではなく動いた向きへ引いたとみなす。
 * 押している間に縦横それぞれ標準偏差 6px で指が動く人が、引いたことになる割合を 1% 以内に保つ値。
 */
export const SWIPE_DISTANCE_PX = 19;

/**
 * 隣の点に届かずに離した短い動きを、なぞりとみなす押し始めの範囲（点から縦横それぞれ）。
 * これより辺の中ほどから押し始めたら、押した指が滑ったものとみなし、押した辺を変える。
 */
const SWIPE_START_REACH = 0.35;

/** 縦横の小さい方の動きが、大きい方のこの割合を超えたら、向きが決まらないとみなす。 */
const SWIPE_DIAGONAL_RATIO = 0.7;

/** 速く動いた指が間の点を飛ばさないよう、前の位置からの動きをこの間隔で補う。 */
const TRACE_SAMPLE_STEP = 1 / 6;

const unitByDirection = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<LoopPuzzleDirection, BoardPoint>;

function getDominantDirection(dx: number, dy: number): LoopPuzzleDirection {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? "right" : "left";
  }
  return dy > 0 ? "down" : "up";
}

/** 短く動いた指がなぞった1本を、始めの点と終わりの点で返す。向きが決まらなければ `null`。 */
export function findSwipedDots(
  grid: LoopPuzzleGrid,
  from: BoardPoint,
  to: BoardPoint,
): readonly [number, number] | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distances = [Math.abs(dx), Math.abs(dy)];
  if (Math.min(...distances) > Math.max(...distances) * SWIPE_DIAGONAL_RATIO) {
    return null;
  }
  const direction = getDominantDirection(dx, dy);
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const { x: unitX, y: unitY } = unitByDirection[direction];
  // 引く辺の始めの点は、動きの真ん中から、動いた向きの逆へ半間隔戻った所の近くにある。
  const start = findNearestDot(grid, {
    x: middle.x - unitX / 2,
    y: middle.y - unitY / 2,
  });
  const end = getLoopPuzzleNeighborDot(grid, start, direction);
  return end === null ? null : [start, end];
}

function getDistanceFromDot(
  grid: LoopPuzzleGrid,
  dot: number,
  point: BoardPoint,
): number {
  const { x, y } = clampToDots(grid, point);
  const center = getDotPoint(grid, dot);
  return Math.max(Math.abs(x - center.x), Math.abs(y - center.y));
}

export function hasLeftDot(
  grid: LoopPuzzleGrid,
  dot: number,
  point: BoardPoint,
): boolean {
  return getDistanceFromDot(grid, dot, point) > TRACE_ADVANCE;
}

/** `dot` の近くの `point` から押し始めた短い動きを、なぞりとみなすか。 */
export function canSwipeFromDot(
  grid: LoopPuzzleGrid,
  dot: number,
  point: BoardPoint,
): boolean {
  return getDistanceFromDot(grid, dot, point) <= SWIPE_START_REACH;
}

/** 指が `point` にあるときに、今の点から順に進む点。 */
export function listDotsToward(
  grid: LoopPuzzleGrid,
  current: number,
  point: BoardPoint,
  advance: number,
): number[] {
  const { x, y } = clampToDots(grid, point);
  const dots: number[] = [];
  let dot = current;
  for (;;) {
    const center = getDotPoint(grid, dot);
    const dx = x - center.x;
    const dy = y - center.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= advance) {
      return dots;
    }
    const next = getLoopPuzzleNeighborDot(
      grid,
      dot,
      getDominantDirection(dx, dy),
    );
    if (next === null) {
      return dots;
    }
    dots.push(next);
    dot = next;
  }
}

export function listTracedDots(
  grid: LoopPuzzleGrid,
  current: number,
  from: BoardPoint,
  to: BoardPoint,
): number[] {
  const sampleCount = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / TRACE_SAMPLE_STEP),
  );
  const dots: number[] = [];
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount;
    const point = {
      x: from.x + (to.x - from.x) * ratio,
      y: from.y + (to.y - from.y) * ratio,
    };
    dots.push(
      ...listDotsToward(grid, dots.at(-1) ?? current, point, TRACE_ADVANCE),
    );
  }
  return dots;
}
