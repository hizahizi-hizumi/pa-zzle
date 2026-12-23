/** 盤面の左上を原点に、マス幅を 1 とした座標。 */
export type BoardPoint = { x: number; y: number };

export type BoardSize = { width: number; height: number };

/** 指が1つのマスから次のマスへ移ったこと。斜めに移ることもある。マス番号は行優先（row * width + column）。 */
export type BoardTraceStep = {
  from: number;
  to: number;
  horizontalFirst: boolean;
};

const FINGER_TRACE_STEP = 1 / 6;

// 指のぶれで隣のマスへ移らないよう、境目をこの幅だけ越えてから移す。
const CELL_SWITCH_INSET = 0.15;

// 引き込むマスの手前で指が止まっても届くよう、境目のこの幅だけ手前で入れる。
const PULLING_CELL_REACH = 0.15;

export function findBoardCellAt(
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

function findSwitchOffset(
  value: number,
  start: number,
  inset: number,
): -1 | 0 | 1 {
  if (value <= start - inset) {
    return -1;
  }
  return value >= start + 1 + inset ? 1 : 0;
}

function findFingerCell(
  { width, height }: BoardSize,
  point: BoardPoint,
  current: number,
  pullingCell: number | null,
): number {
  const row = Math.floor(current / width);
  const column = current % width;
  const x = Math.min(Math.max(point.x, 0), width);
  const y = Math.min(Math.max(point.y, 0), height);
  function findOffset(inset: number) {
    return {
      row: findSwitchOffset(y, row, inset),
      column: findSwitchOffset(x, column, inset),
    };
  }
  const reached = findOffset(-PULLING_CELL_REACH);
  const reachedCell = current + reached.row * width + reached.column;
  if (
    reachedCell === pullingCell &&
    // 行の端の外は、番号では隣の行の端のマスになる。
    column + reached.column >= 0 &&
    column + reached.column < width &&
    Math.abs(reached.row) + Math.abs(reached.column) === 1
  ) {
    return reachedCell;
  }
  const switched = findOffset(CELL_SWITCH_INSET);
  return current + switched.row * width + switched.column;
}

/** 指が `from` から `to` へ動く間に移ったマスを、順に返す。`pullingCell` は、隣から指を引き込むマス。 */
export function listBoardFingerSteps(
  size: BoardSize,
  from: BoardPoint,
  to: BoardPoint,
  current: number,
  pullingCell: number | null = null,
): { steps: BoardTraceStep[]; cell: number } {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const sampleCount = Math.max(
    1,
    Math.ceil(Math.hypot(deltaX, deltaY) / FINGER_TRACE_STEP),
  );
  const steps: BoardTraceStep[] = [];
  let cell = current;
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount;
    const next = findFingerCell(
      size,
      { x: from.x + deltaX * ratio, y: from.y + deltaY * ratio },
      cell,
      pullingCell,
    );
    if (next !== cell) {
      steps.push({
        from: cell,
        to: next,
        horizontalFirst: Math.abs(deltaX) >= Math.abs(deltaY),
      });
      cell = next;
    }
  }
  return { steps, cell };
}
