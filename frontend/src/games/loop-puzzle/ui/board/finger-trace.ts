import {
  getLoopPuzzleNeighborDot,
  type LoopPuzzleDirection,
  type LoopPuzzleGrid,
} from "@/games/loop-puzzle/puzzle/grid";
import {
  type BoardPoint,
  clampToDots,
  getDotPoint,
} from "@/games/loop-puzzle/ui/board/board-geometry";

/** 今の点から縦横の大きい方へ、点の間隔のこの割合を超えて進んだら、隣の点まで引く。 */
export const TRACE_ADVANCE = 0.65;

/** 指を離したときは、この割合を超えて進んでいれば引く。半分より小さくすると、隣り合う2点の間を行き来し続ける。 */
export const TRACE_RELEASE_ADVANCE = 0.5;

/** 押した所からこの長さだけ動くまでは、押している途中の指のずれとみなす。 */
export const TRACE_START_DISTANCE_PX = 16;

/** 速く動いた指が間の点を飛ばさないよう、前の位置からの動きをこの間隔で補う。 */
const TRACE_SAMPLE_STEP = 1 / 6;

function getDominantDirection(dx: number, dy: number): LoopPuzzleDirection {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? "right" : "left";
  }
  return dy > 0 ? "down" : "up";
}

export function hasLeftDot(
  grid: LoopPuzzleGrid,
  dot: number,
  point: BoardPoint,
): boolean {
  const { x, y } = clampToDots(grid, point);
  const center = getDotPoint(grid, dot);
  return (
    Math.max(Math.abs(x - center.x), Math.abs(y - center.y)) > TRACE_ADVANCE
  );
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
