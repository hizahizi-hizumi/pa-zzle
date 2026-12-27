import {
  getPearlLoopNeighborCell,
  type PearlLoopDirection,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";
import {
  type BoardPoint,
  clampToCellCenters,
  findNearestCell,
  getCellCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";

/** 今のマスの中央から縦横の大きい方へ、マスの一辺のこの割合を超えて進んだら、隣のマスへ移る。 */
const TRACE_ADVANCE = 0.65;

/** 指を離したときは、この割合を超えて進んでいれば移る。半分より小さくすると、隣り合う2マスの間を行き来し続ける。 */
const TRACE_RELEASE_ADVANCE = 0.5;

/** 押した所からこの長さだけ動くまでは、押している間の指のずれとみなす。 */
export const TRACE_START_DISTANCE_PX = 16;

/**
 * 隣のマスに届かずに離しても、これだけ動いていれば、押したのではなく動いた向きへなぞったとみなす。
 * 押している間に縦横それぞれ標準偏差 6px で指が動く人が、なぞったことになる割合を 1% 以内に保つ値。
 */
export const SWIPE_DISTANCE_PX = 19;

/**
 * 隣のマスに届かずに離した短い動きを、なぞりとみなす押し始めの範囲（マスの中央から縦横それぞれ）。
 * これより境目の近くから押し始めたら、押した指が滑ったものとみなし、押した境目を変える。
 */
const SWIPE_START_REACH = 0.35;

/** 縦横の小さい方の動きが、大きい方のこの割合を超えたら、なぞった向きが決まらないとみなす。 */
const SWIPE_DIAGONAL_RATIO = 0.7;

/** 速く動いた指が間のマスを飛ばさないよう、前の位置からの動きをこの間隔で補う。 */
const TRACE_SAMPLE_STEP = 1 / 6;

const unitByDirection = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<PearlLoopDirection, BoardPoint>;

function getDominantDirection(dx: number, dy: number): PearlLoopDirection {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? "right" : "left";
  }
  return dy > 0 ? "down" : "up";
}

function listCellsToward(
  grid: PearlLoopGrid,
  current: number,
  point: BoardPoint,
  advance: number,
): number[] {
  const { x, y } = clampToCellCenters(grid, point);
  const cells: number[] = [];
  let cell = current;
  for (;;) {
    const center = getCellCenter(grid, cell);
    const dx = x - center.x;
    const dy = y - center.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= advance) {
      return cells;
    }
    const next = getPearlLoopNeighborCell(
      grid,
      cell,
      getDominantDirection(dx, dy),
    );
    if (next === null) {
      return cells;
    }
    cells.push(next);
    cell = next;
  }
}

/** 指が `from` から `to` へ動く間に、`current` のマスから順に移るマス。 */
export function listTracedCells(
  grid: PearlLoopGrid,
  current: number,
  from: BoardPoint,
  to: BoardPoint,
): number[] {
  const sampleCount = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / TRACE_SAMPLE_STEP),
  );
  const cells: number[] = [];
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount;
    const point = {
      x: from.x + (to.x - from.x) * ratio,
      y: from.y + (to.y - from.y) * ratio,
    };
    cells.push(
      ...listCellsToward(grid, cells.at(-1) ?? current, point, TRACE_ADVANCE),
    );
  }
  return cells;
}

/** 指を離した所で、`current` のマスからさらに移るマス。 */
export function listReleasedCells(
  grid: PearlLoopGrid,
  current: number,
  point: BoardPoint,
): number[] {
  return listCellsToward(grid, current, point, TRACE_RELEASE_ADVANCE);
}

/** `point` から押し始めた短い動きを、なぞりとみなすか。 */
export function canSwipeFrom(grid: PearlLoopGrid, point: BoardPoint): boolean {
  const { x, y } = clampToCellCenters(grid, point);
  const center = getCellCenter(grid, findNearestCell(grid, point));
  return (
    Math.max(Math.abs(x - center.x), Math.abs(y - center.y)) <=
    SWIPE_START_REACH
  );
}

/** 隣のマスに届かずに離した短いなぞりが指す、始めと終わりのマス。向きが決まらなければ `null`。 */
export function findSwipedCells(
  grid: PearlLoopGrid,
  from: BoardPoint,
  to: BoardPoint,
): readonly [number, number] | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const [shorter = 0, longer = 0] = [Math.abs(dx), Math.abs(dy)].toSorted(
    (one, other) => one - other,
  );
  if (shorter > longer * SWIPE_DIAGONAL_RATIO) {
    return null;
  }
  const direction = getDominantDirection(dx, dy);
  const unit = unitByDirection[direction];
  // 動きの真ん中が境目の近くにあるので、始めのマスは、そこから動いた向きの逆へ半マス戻った所にある。
  const start = findNearestCell(grid, {
    x: (from.x + to.x - unit.x) / 2,
    y: (from.y + to.y - unit.y) / 2,
  });
  const end = getPearlLoopNeighborCell(grid, start, direction);
  return end === null ? null : [start, end];
}
