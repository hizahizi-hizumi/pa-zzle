import { getHitofudePuzzleCellPosition } from "@/games/hitofude-puzzle/puzzle/board";
import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";

/** 盤面の左上を原点に、マス幅を 1 とした座標。 */
export type BoardPoint = { x: number; y: number };

export const FINGER_TRACE_STEP = 1 / 6;

export const CELL_SWITCH_INSET = 0.15;

export function findCellAt(size: number, { x, y }: BoardPoint): number | null {
  const column = Math.floor(x);
  const row = Math.floor(y);
  if (column < 0 || row < 0 || column >= size || row >= size) {
    return null;
  }
  return row * size + column;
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

function findFingerCell(
  size: number,
  point: BoardPoint,
  current: number,
): number {
  const { row, column } = getHitofudePuzzleCellPosition(size, current);
  const x = Math.min(Math.max(point.x, 0), size);
  const y = Math.min(Math.max(point.y, 0), size);
  const nextRow = row + findSwitchOffset(y, row);
  const nextColumn = column + findSwitchOffset(x, column);
  return nextRow * size + nextColumn;
}

export function listFingerSteps(
  size: number,
  from: BoardPoint,
  to: BoardPoint,
  current: number,
): { steps: HitofudePuzzleTraceStep[]; cell: number } {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const sampleCount = Math.max(
    1,
    Math.ceil(Math.hypot(deltaX, deltaY) / FINGER_TRACE_STEP),
  );
  const steps: HitofudePuzzleTraceStep[] = [];
  let cell = current;
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount;
    const next = findFingerCell(
      size,
      { x: from.x + deltaX * ratio, y: from.y + deltaY * ratio },
      cell,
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
