import {
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";

/** 図の座標。盤面の左上を原点に、マス幅を 1 とする。 */
export type LineConnectFigurePoint = { x: number; y: number };

/** 布の縁が盤面の外へ出る幅。 */
export const LINE_CONNECT_CLOTH_MARGIN = 0.18;

/** 糸が曲がるマスで、中心の手前と先のこの長さだけを丸める。 */
const CORNER_RADIUS = 0.28;

export function getLineConnectCellCenter(
  { width }: Pick<LineConnectBoard, "width">,
  cell: number,
): LineConnectFigurePoint {
  const { row, column } = getLineConnectCellPosition({ width }, cell);
  return { x: column + 0.5, y: row + 0.5 };
}

function describeCorner(
  previous: LineConnectFigurePoint,
  corner: LineConnectFigurePoint,
  next: LineConnectFigurePoint,
): string {
  if (previous.x === next.x || previous.y === next.y) {
    return "";
  }
  function describeNear({ x, y }: LineConnectFigurePoint): string {
    return `${corner.x + (x - corner.x) * CORNER_RADIUS} ${corner.y + (y - corner.y) * CORNER_RADIUS}`;
  }
  return `L${describeNear(previous)}Q${corner.x} ${corner.y} ${describeNear(next)}`;
}

/** マスの中心を結び、曲がるマスの角を丸めた糸の道筋。 */
export function describeLineConnectThread(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
): string {
  const points = path.map((cell) => getLineConnectCellCenter(board, cell));
  return points
    .map(function describePoint(point, index) {
      const previous = points[index - 1];
      const next = points[index + 1];
      if (previous === undefined) {
        return `M${point.x} ${point.y}`;
      }
      return next === undefined
        ? `L${point.x} ${point.y}`
        : describeCorner(previous, point, next);
    })
    .join("");
}

/** 先端が向いている角度（度）。右が 0 で、時計回りに増える。 */
export function getLineConnectHeadAngle(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
): number {
  const [previous, head] = path
    .slice(-2)
    .map((cell) => getLineConnectCellCenter(board, cell)) as [
    LineConnectFigurePoint,
    LineConnectFigurePoint,
  ];
  return (Math.atan2(head.y - previous.y, head.x - previous.x) * 180) / Math.PI;
}

/** 角の丸みを、この数の短い直線でなぞる。 */
const CORNER_SEGMENTS = 8;

function listThreadPoints(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
): LineConnectFigurePoint[] {
  const points = path.map((cell) => getLineConnectCellCenter(board, cell));
  return points.flatMap(function listCornerPoints(corner, index) {
    const previous = points[index - 1];
    const next = points[index + 1];
    if (previous === undefined || next === undefined) {
      return [corner];
    }
    return Array.from({ length: CORNER_SEGMENTS + 1 }, (_, segment) => {
      const ratio = segment / CORNER_SEGMENTS;
      const before = CORNER_RADIUS * (1 - ratio) ** 2;
      const after = CORNER_RADIUS * ratio ** 2;
      return {
        x:
          corner.x +
          (previous.x - corner.x) * before +
          (next.x - corner.x) * after,
        y:
          corner.y +
          (previous.y - corner.y) * before +
          (next.y - corner.y) * after,
      };
    });
  });
}

type LineConnectStitchShape = {
  /** 隣の目との間隔。 */
  interval: number;
  /** 1目めを置く、道筋の始まりからの長さ。 */
  offset: number;
  /** 道筋に直角な向きの、中心から端までの長さ。 */
  reach: number;
  /** 道筋の向きの、中心から端までの長さ。大きいほど斜めになる。 */
  slant: number;
};

/** 道筋に沿って等しい間隔で並ぶ、斜めの刺し目。 */
export function describeLineConnectStitches(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
  { interval, offset, reach, slant }: LineConnectStitchShape,
): string {
  const points = listThreadPoints(board, path);
  const stitches: string[] = [];
  let untilNext = offset;
  for (const [index, end] of points.slice(1).entries()) {
    const start = points[index]!;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const alongX = (end.x - start.x) / length;
    const alongY = (end.y - start.y) / length;
    const spreadX = alongX * slant - alongY * reach;
    const spreadY = alongY * slant + alongX * reach;
    for (; untilNext <= length; untilNext += interval) {
      const x = start.x + alongX * untilNext;
      const y = start.y + alongY * untilNext;
      stitches.push(
        `M${(x - spreadX).toFixed(3)} ${(y - spreadY).toFixed(3)}L${(x + spreadX).toFixed(3)} ${(y + spreadY).toFixed(3)}`,
      );
    }
    untilNext -= length;
  }
  return stitches.join("");
}
