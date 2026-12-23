import {
  areLineConnectCellsAdjacent,
  findLineConnectTerminalLine,
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  canLineConnectSelectionReach,
  type LineConnectDrawing,
} from "@/games/line-connect/puzzle/drawing";
import type { LineConnectTraceStep } from "@/games/line-connect/puzzle/transitions";

/** 盤面の左上を原点に、マス幅を 1 とした座標。 */
export type LineConnectBoardPoint = { x: number; y: number };

const FINGER_TRACE_STEP = 1 / 6;

// 指のぶれで隣のマスへ移らないよう、境目をこの幅だけ越えてから移す。
const CELL_SWITCH_INSET = 0.15;

// 相手の丸の手前で線が止まらないよう、境目のこの幅だけ手前で入れる。
const GOAL_ENTRY_REACH = 0.15;

const TERMINAL_GRIP_RADIUS = 0.75;

function findCellAt(
  { width, height }: LineConnectBoard,
  { x, y }: LineConnectBoardPoint,
): number | null {
  const column = Math.floor(x);
  const row = Math.floor(y);
  if (column < 0 || row < 0 || column >= width || row >= height) {
    return null;
  }
  return row * width + column;
}

function findNearestTerminal(
  board: LineConnectBoard,
  { x, y }: LineConnectBoardPoint,
): number | null {
  const [nearest] = board.pairs
    .flat()
    .map(function measureDistance(cell) {
      const { row, column } = getLineConnectCellPosition(board, cell);
      return { cell, distance: Math.hypot(column + 0.5 - x, row + 0.5 - y) };
    })
    .filter(({ distance }) => distance <= TERMINAL_GRIP_RADIUS)
    .sort((left, right) => left.distance - right.distance);
  return nearest?.cell ?? null;
}

/** 押した所から、握るマスを決める。押しても何も起きないマスでは、近くの丸を握る。 */
export function findLineConnectPressedCell(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  point: LineConnectBoardPoint,
): number | null {
  const cell = findCellAt(board, point);
  if (
    cell === null ||
    findLineConnectTerminalLine(board, cell) !== null ||
    drawing.lines.some((path) => path.includes(cell)) ||
    canLineConnectSelectionReach(board, drawing, cell)
  ) {
    return cell;
  }
  return findNearestTerminal(board, point) ?? cell;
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
  board: LineConnectBoard,
  point: LineConnectBoardPoint,
  current: number,
  goal: number | null,
): number {
  const { width, height } = board;
  const { row, column } = getLineConnectCellPosition(board, current);
  const x = Math.min(Math.max(point.x, 0), width);
  const y = Math.min(Math.max(point.y, 0), height);
  function findCellWithInset(inset: number): number {
    return (
      (row + findSwitchOffset(y, row, inset)) * width +
      column +
      findSwitchOffset(x, column, inset)
    );
  }
  if (
    goal !== null &&
    areLineConnectCellsAdjacent(board, current, goal) &&
    findCellWithInset(-GOAL_ENTRY_REACH) === goal
  ) {
    return goal;
  }
  return findCellWithInset(CELL_SWITCH_INSET);
}

export function listLineConnectFingerSteps(
  board: LineConnectBoard,
  from: LineConnectBoardPoint,
  to: LineConnectBoardPoint,
  current: number,
  goal: number | null,
): { steps: LineConnectTraceStep[]; cell: number } {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const sampleCount = Math.max(
    1,
    Math.ceil(Math.hypot(deltaX, deltaY) / FINGER_TRACE_STEP),
  );
  const steps: LineConnectTraceStep[] = [];
  let cell = current;
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount;
    const next = findFingerCell(
      board,
      { x: from.x + deltaX * ratio, y: from.y + deltaY * ratio },
      cell,
      goal,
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

export const _private = {
  CELL_SWITCH_INSET,
  GOAL_ENTRY_REACH,
  TERMINAL_GRIP_RADIUS,
};
