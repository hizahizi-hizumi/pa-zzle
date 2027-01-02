import {
  getPipePuzzleCellPosition,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import type { PipeDirection, PipeKind } from "@/games/pipe-puzzle/puzzle/pipe";

// 盤の図は、どれもマスの一辺を1、盤の左上を原点とする。パイプは、マスの真ん中を原点にして描く。

/** 隣り合うマスの間に背景の細い線が見えないよう、口を隣のマスへわずかに延ばす。 */
const JOINT_OVERLAP = 0.01;
const REACH = 0.5 + JOINT_OVERLAP;
const ELBOW_RADIUS = 0.25;
const ELBOW_ARC_LENGTH = (Math.PI / 2) * ELBOW_RADIUS;

export type FigurePoint = { x: number; y: number };

/** 回していない向きの形。 */
export const pipePaths = {
  end: `M0 ${-REACH}V0`,
  straight: `M0 ${-REACH}V${REACH}`,
  curve: `M0 ${-REACH}V${-ELBOW_RADIUS}A${ELBOW_RADIUS} ${ELBOW_RADIUS} 0 0 0 ${ELBOW_RADIUS} 0H${REACH}`,
  tee: `M0 ${-REACH}V${REACH}M0 0H${REACH}`,
} as const satisfies Record<PipeKind, string>;

const directionVectors = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<PipeDirection, FigurePoint>;

export function getCellCenter(
  board: Pick<PipePuzzleBoard, "columns">,
  cellIndex: number,
): FigurePoint {
  const { row, column } = getPipePuzzleCellPosition(board, cellIndex);
  return { x: column + 0.5, y: row + 0.5 };
}

/** マスの区切りと外枠の線。 */
export function createGridPath({ columns, rows }: PipePuzzleBoard): string {
  const columnLines = Array.from(
    { length: columns + 1 },
    (_, index) => `M${index} 0v${rows}`,
  );
  const rowLines = Array.from(
    { length: rows + 1 },
    (_, index) => `M0 ${index}h${columns}`,
  );
  return [...columnLines, ...rowLines].join("");
}

function moveToward(
  { x, y }: FigurePoint,
  direction: PipeDirection,
  distance: number,
): FigurePoint {
  const vector = directionVectors[direction];
  return { x: x + vector.x * distance, y: y + vector.y * distance };
}

function findDirection(from: FigurePoint, to: FigurePoint): PipeDirection {
  return to.x === from.x
    ? to.y > from.y
      ? "down"
      : "up"
    : to.x > from.x
      ? "right"
      : "left";
}

function formatPoint({ x, y }: FigurePoint): string {
  return `${x} ${y}`;
}

/** 時計回りに曲がるなら 1。SVG の円弧の sweep-flag に渡す。 */
function getSweepFlag(entry: PipeDirection, exit: PipeDirection): 0 | 1 {
  const from = directionVectors[entry];
  const to = directionVectors[exit];
  return from.x * to.y - from.y * to.x > 0 ? 0 : 1;
}

/** `route` のマスを順にたどり、最初と最後のマスの真ん中を結ぶ、パイプの中心の線。 */
export function createRouteLine(
  board: PipePuzzleBoard,
  route: readonly number[],
): { path: string; length: number } {
  const centers = route.map((cellIndex) => getCellCenter(board, cellIndex));
  const [start] = centers;
  if (start === undefined) {
    return { path: "", length: 0 };
  }
  let path = `M${formatPoint(start)}`;
  let length = Math.max(0, centers.length - 1);
  centers.slice(1).forEach((center, index) => {
    const previous = centers[index]!;
    const next = centers[index + 2];
    const turnsHere =
      next !== undefined && board.pipes[route[index + 1]!] === "curve";
    if (!turnsHere) {
      path += `L${formatPoint(center)}`;
      return;
    }
    const entry = findDirection(center, previous);
    const exit = findDirection(center, next);
    path += `L${formatPoint(moveToward(center, entry, ELBOW_RADIUS))}A${ELBOW_RADIUS} ${ELBOW_RADIUS} 0 0 ${getSweepFlag(entry, exit)} ${formatPoint(moveToward(center, exit, ELBOW_RADIUS))}`;
    length += ELBOW_ARC_LENGTH - ELBOW_RADIUS * 2;
  });
  return { path, length };
}

export type WaterFlowLine = {
  path: string;
  length: number;
  /** 水の出る所から、この線の始まりまでの長さ。 */
  distanceFromSource: number;
};

/**
 * 水の出る所から行き止まりまでの道を、同じ所を2回描かない線に分ける。2本目からは、先に描いた線との分かれ道から始める。
 * 同じ所に重ねて描くと、線の縁が濃くなり、そこだけ太く見えるため。
 */
export function createWaterFlowLines(
  board: PipePuzzleBoard,
  routes: readonly (readonly number[])[],
): WaterFlowLine[] {
  const drawnCells = new Set<number>();
  return routes.map((route) => {
    const firstNewIndex = route.findIndex(
      (cellIndex) => !drawnCells.has(cellIndex),
    );
    const startIndex = Math.max(0, firstNewIndex - 1);
    for (const cellIndex of route) {
      drawnCells.add(cellIndex);
    }
    return {
      ...createRouteLine(board, route.slice(startIndex)),
      distanceFromSource: createRouteLine(board, route.slice(0, startIndex + 1))
        .length,
    };
  });
}
