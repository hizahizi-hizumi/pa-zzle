import { playFigureProportions } from "@/components/play-figure-proportions";
import {
  findPearlLoopEdgeToward,
  getPearlLoopCellPosition,
  getPearlLoopEdgeCells,
  type PearlLoopDirection,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";

/** 盤面の左上の角を原点に、マスの一辺を 1 とした座標。 */
export type BoardPoint = { x: number; y: number };

/** 盤面の絵で、マスの外側に空ける余白。 */
export const BOARD_MARGIN = 0.06;

/** 真珠の半径。マスの一辺を 1 とする。 */
export const PEARL_RADIUS = playFigureProportions.smallestDiscRadius;

/** 盤の端のマスを外側からもなぞり始められるよう、指を受ける範囲を盤の外へ広げる幅。 */
export const INPUT_REACH = 0.5;

export function getBoardAspectRatio({ columns, rows }: PearlLoopGrid): number {
  return (columns + BOARD_MARGIN * 2) / (rows + BOARD_MARGIN * 2);
}

/** 盤面の絵の幅が、左右の端のマスに置いた真珠の縁から縁までの長さの何倍か。 */
export function getBoardToPearlWidthRatio({ columns }: PearlLoopGrid): number {
  return (columns + BOARD_MARGIN * 2) / (columns - 1 + PEARL_RADIUS * 2);
}

export function getCellCenter(grid: PearlLoopGrid, cell: number): BoardPoint {
  const { row, column } = getPearlLoopCellPosition(grid, cell);
  return { x: column + 0.5, y: row + 0.5 };
}

/** 2マスの境目の真ん中。 */
export function getEdgeCenter(grid: PearlLoopGrid, edge: number): BoardPoint {
  const [first, second] = getPearlLoopEdgeCells(grid, edge);
  const start = getCellCenter(grid, first);
  const end = getCellCenter(grid, second);
  return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
}

type InputFrame = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** `frame` は、盤面の押せる範囲（マスから `INPUT_REACH` だけ外側まで）の外接矩形。 */
export function toBoardPoint(
  { columns, rows }: PearlLoopGrid,
  frame: InputFrame,
  clientX: number,
  clientY: number,
): BoardPoint {
  return {
    x:
      ((clientX - frame.left) / frame.width) * (columns + INPUT_REACH * 2) -
      INPUT_REACH,
    y:
      ((clientY - frame.top) / frame.height) * (rows + INPUT_REACH * 2) -
      INPUT_REACH,
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

export function clampToCellCenters(
  { columns, rows }: PearlLoopGrid,
  { x, y }: BoardPoint,
): BoardPoint {
  return { x: clamp(x, 0.5, columns - 0.5), y: clamp(y, 0.5, rows - 0.5) };
}

export function findNearestCell(
  { columns, rows }: PearlLoopGrid,
  { x, y }: BoardPoint,
): number {
  const column = clamp(Math.floor(x), 0, columns - 1);
  const row = clamp(Math.floor(y), 0, rows - 1);
  return row * columns + column;
}

/**
 * マスの中央から縦横にこの長さまでは、どの境目とも言えないとみなす。
 * マスの一辺 41.5px（iPhone 16 相当の 8×10）で、境目を狙う指が標準偏差 8px でぶれても、何も選ばない割合の増えが 4% に収まる。
 */
const CELL_CENTER_NEUTRAL_REACH = 0.15;

/** 押したマスの4つの辺のうち、いちばん近い境目。いちばん近いのが盤の外枠なら、離れた境目を選ばずに `null` を返す。 */
export function findPressedEdge(
  grid: PearlLoopGrid,
  point: BoardPoint,
): number | null {
  const cell = findNearestCell(grid, point);
  const center = getCellCenter(grid, cell);
  const dx = clamp(point.x - center.x, -0.5, 0.5);
  const dy = clamp(point.y - center.y, -0.5, 0.5);
  if (Math.max(Math.abs(dx), Math.abs(dy)) < CELL_CENTER_NEUTRAL_REACH) {
    return null;
  }
  const [nearest] = (
    [
      ["up", -dy],
      ["right", dx],
      ["down", dy],
      ["left", -dx],
    ] as const satisfies readonly (readonly [PearlLoopDirection, number])[]
  ).toSorted(([, one], [, other]) => other - one);
  return nearest === undefined
    ? null
    : findPearlLoopEdgeToward(grid, cell, nearest[0]);
}
