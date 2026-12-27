import {
  countLoopPuzzleEdges,
  getLoopPuzzleDotAt,
  getLoopPuzzleDotPosition,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
} from "@/games/loop-puzzle/puzzle/grid";

/** 左上の点を原点に、点の間隔を 1 とした座標。 */
export type BoardPoint = { x: number; y: number };

/** 盤面の絵で、点のまわりに空ける余白。 */
export const BOARD_MARGIN = 0.3;

const FULL_WIDTH_PX = 361;
const FULL_WIDTH_MIN_COLUMNS = 5;

/**
 * 盤の幅が 361px（幅 393px の画面での大きさ）のときの 1px。点の間隔を 1 とした長さ。
 * 横5マスより狭い盤は遊び方とチュートリアルにだけ出て、点の間隔が横5マスの盤より大きく変わらないので、横5マスとして求める。
 */
export function getBoardPixelLength({ columns }: LoopPuzzleGrid): number {
  return (
    (Math.max(columns, FULL_WIDTH_MIN_COLUMNS) + BOARD_MARGIN * 2) /
    FULL_WIDTH_PX
  );
}

/** 余白まで含めた、盤面の絵の外枠。 */
export function getBoardFrame({ columns, rows }: LoopPuzzleGrid) {
  return {
    x: -BOARD_MARGIN,
    y: -BOARD_MARGIN,
    width: columns + BOARD_MARGIN * 2,
    height: rows + BOARD_MARGIN * 2,
  };
}

export function getBoardAspectRatio(grid: LoopPuzzleGrid): number {
  const { width, height } = getBoardFrame(grid);
  return width / height;
}

/** 盤面の絵の幅のうち、左端の点から右端の点までが占める割合。 */
export function getDotsWidthRatio(grid: LoopPuzzleGrid): number {
  return grid.columns / getBoardFrame(grid).width;
}

/** 点に重ねる物を置く正方形の一辺。 */
export const DOT_OVERLAY_SIDE = 0.56;

/** 端の辺を外側から押しても受けるよう、押せる範囲を端の点から広げる幅。 */
export const INPUT_REACH = 0.5;

export function getDotPoint(grid: LoopPuzzleGrid, dot: number): BoardPoint {
  const { row, column } = getLoopPuzzleDotPosition(grid, dot);
  return { x: column, y: row };
}

export function getEdgeCenter(grid: LoopPuzzleGrid, edge: number): BoardPoint {
  const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
  const start = getDotPoint(grid, from);
  const end = getDotPoint(grid, to);
  return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
}

export function getCellCenter(
  { columns }: LoopPuzzleGrid,
  cell: number,
): BoardPoint {
  return { x: (cell % columns) + 0.5, y: Math.floor(cell / columns) + 0.5 };
}

type InputFrame = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** `frame` は、盤面の押せる範囲（端の点から `INPUT_REACH` だけ外側まで）の外接矩形。 */
export function toBoardPoint(
  { columns, rows }: LoopPuzzleGrid,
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

export function clampToDots(
  { columns, rows }: LoopPuzzleGrid,
  { x, y }: BoardPoint,
): BoardPoint {
  return { x: clamp(x, 0, columns), y: clamp(y, 0, rows) };
}

export function findNearestDot(
  grid: LoopPuzzleGrid,
  point: BoardPoint,
): number {
  const { x, y } = clampToDots(grid, point);
  return (
    getLoopPuzzleDotAt(grid, { row: Math.round(y), column: Math.round(x) }) ?? 0
  );
}

function getDistanceToEdge(
  grid: LoopPuzzleGrid,
  edge: number,
  { x, y }: BoardPoint,
): number {
  const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
  const start = getDotPoint(grid, from);
  const end = getDotPoint(grid, to);
  return Math.hypot(x - clamp(x, start.x, end.x), y - clamp(y, start.y, end.y));
}

function findNearestEdge(grid: LoopPuzzleGrid, point: BoardPoint): number {
  let nearestEdge = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (let edge = 0; edge < countLoopPuzzleEdges(grid); edge += 1) {
    const distance = getDistanceToEdge(grid, edge, point);
    if (distance < nearestDistance) {
      nearestEdge = edge;
      nearestDistance = distance;
    }
  }
  return nearestEdge;
}

/**
 * マスの中央から、どの辺とも言えないとみなす距離。
 * 点の間隔 39.5px（iPhone 16 相当の 8×10）で、辺の中央を狙う指が標準偏差 8px でぶれても、何も選ばない割合が 1% に収まる最大の値。
 */
const CELL_CENTER_NEUTRAL_RADIUS = 0.088;

function isAroundCellCenter(
  { columns, rows }: LoopPuzzleGrid,
  { x, y }: BoardPoint,
): boolean {
  const column = Math.floor(x);
  const row = Math.floor(y);
  return (
    column >= 0 &&
    row >= 0 &&
    column < columns &&
    row < rows &&
    Math.hypot(x - column - 0.5, y - row - 0.5) < CELL_CENTER_NEUTRAL_RADIUS
  );
}

/**
 * 点から、どの辺とも言えないとみなす距離。
 * `CELL_CENTER_NEUTRAL_RADIUS` と同じ指のぶれで、マスの中央と合わせて何も選ばない割合が 1.5% に収まる最大の値。
 */
const DOT_NEUTRAL_RADIUS = 0.065;

function isOnDot(grid: LoopPuzzleGrid, point: BoardPoint): boolean {
  const { x, y } = getDotPoint(grid, findNearestDot(grid, point));
  return Math.hypot(point.x - x, point.y - y) < DOT_NEUTRAL_RADIUS;
}

export function findPressedEdge(
  grid: LoopPuzzleGrid,
  point: BoardPoint,
): number | null {
  return isAroundCellCenter(grid, point) || isOnDot(grid, point)
    ? null
    : findNearestEdge(grid, point);
}
