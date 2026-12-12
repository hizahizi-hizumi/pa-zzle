/** 盤面の左上を原点に、マス幅を 1 とした座標。 */
export type BoardPoint = { x: number; y: number };

export type BoardSize = { width: number; height: number };

/**
 * 指の動きをたどる刻み（マス幅に対する割合）。前の位置から今の位置までをこの刻みでたどり、
 * 速く動いた指がイベントの間に通り越したマスも順に拾う。
 */
const POINTER_TRACE_STEP = 1 / 6;

/**
 * 今のマスから隣のマスへ移ったとみなすのに、指が今のマスの縁から外へ出ていなければならない距離（マス幅に対する割合）。
 * 縁の近くの手ぶれで隣のマスを塗らないようにする。横と縦で別々に測る。
 */
export const CELL_SWITCH_INSET = 0.15;

export function findCellAt(
  { width, height }: BoardSize,
  { x, y }: BoardPoint,
): number | null {
  const column = Math.floor(x);
  const row = Math.floor(y);
  if (column < 0 || row < 0 || column >= width || row >= height) {
    return null;
  }
  return row * width + column;
}

function findSwitchOffset(value: number, start: number): -1 | 0 | 1 {
  if (value <= start - CELL_SWITCH_INSET) {
    return -1;
  }
  if (value >= start + 1 + CELL_SWITCH_INSET) {
    return 1;
  }
  return 0;
}

function findPointerCell(
  { width, height }: BoardSize,
  point: BoardPoint,
  current: number,
): number {
  const row = Math.floor(current / width);
  const column = current % width;
  // 盤面の外の指は盤面の縁にあるとみなし、外を滑らせた指も縁のマスを移る。
  const x = Math.min(Math.max(point.x, 0), width);
  const y = Math.min(Math.max(point.y, 0), height);
  const nextRow = row + findSwitchOffset(y, row);
  const nextColumn = column + findSwitchOffset(x, column);
  return nextRow * width + nextColumn;
}

/** `from` から `to` へ動いた指が、`current` のマスから順に入ったマスと、最後にいるマス。 */
export function listEnteredCells(
  size: BoardSize,
  from: BoardPoint,
  to: BoardPoint,
  current: number,
): { enteredCells: number[]; cell: number } {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const sampleCount = Math.max(
    1,
    Math.ceil(Math.hypot(deltaX, deltaY) / POINTER_TRACE_STEP),
  );
  const enteredCells: number[] = [];
  let cell = current;
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount;
    const next = findPointerCell(
      size,
      { x: from.x + deltaX * ratio, y: from.y + deltaY * ratio },
      cell,
    );
    if (next !== cell) {
      enteredCells.push(next);
      cell = next;
    }
  }
  return { enteredCells, cell };
}
