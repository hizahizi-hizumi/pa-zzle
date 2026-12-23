import {
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";

/** 図の座標。盤面の左上を原点に、マス幅を 1 とする。 */
export type LineConnectFigurePoint = { x: number; y: number };

/** 布の縁が盤面の外へ出る幅。 */
export const LINE_CONNECT_CLOTH_MARGIN = 0.18;

/** 綱のような縫い目の、1目の太さ。 */
export const LINE_CONNECT_ROPE_STITCH_WIDTH = 0.095;

/** 糸が曲がるマスで、中心の手前と先のこの長さを、同じ半径の円の弧で丸める。 */
const CORNER_RADIUS = 0.42;

export function getLineConnectCellCenter(
  { width }: Pick<LineConnectBoard, "width">,
  cell: number,
): LineConnectFigurePoint {
  const { row, column } = getLineConnectCellPosition({ width }, cell);
  return { x: column + 0.5, y: row + 0.5 };
}

function isStraight(
  previous: LineConnectFigurePoint,
  next: LineConnectFigurePoint,
): boolean {
  return previous.x === next.x || previous.y === next.y;
}

function describeCorner(
  previous: LineConnectFigurePoint,
  corner: LineConnectFigurePoint,
  next: LineConnectFigurePoint,
): string {
  if (isStraight(previous, next)) {
    return "";
  }
  function describeNear({ x, y }: LineConnectFigurePoint): string {
    const nearX = corner.x + (x - corner.x) * CORNER_RADIUS;
    const nearY = corner.y + (y - corner.y) * CORNER_RADIUS;
    return `${Number(nearX.toFixed(3))} ${Number(nearY.toFixed(3))}`;
  }
  const turn =
    (corner.x - previous.x) * (next.y - corner.y) -
    (corner.y - previous.y) * (next.x - corner.x);
  return `L${describeNear(previous)}A${CORNER_RADIUS} ${CORNER_RADIUS} 0 0 ${turn > 0 ? 1 : 0} ${describeNear(next)}`;
}

/**
 * マスの中心を結び、曲がるマスの角を丸めた糸の道筋。
 * `endInset` は最後のマスの中心の手前で終える長さ、`startInset` は最初のマスの中心より先から始める長さで、別々に決める。
 */
export function describeLineConnectThread(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
  endInset = 0,
  startInset = 0,
): string {
  const points = path.map((cell) => getLineConnectCellCenter(board, cell));
  return points
    .map(function describePoint(point, index) {
      const previous = points[index - 1];
      const next = points[index + 1];
      if (previous === undefined) {
        const toward = next ?? point;
        return `M${point.x + (toward.x - point.x) * startInset} ${point.y + (toward.y - point.y) * startInset}`;
      }
      return next === undefined
        ? `L${point.x + (previous.x - point.x) * endInset} ${point.y + (previous.y - point.y) * endInset}`
        : describeCorner(previous, point, next);
    })
    .join("");
}

/** 隣のマスの糸との間に筋が出ないよう、マスの境を越えて重ねる長さ。 */
const THREAD_PIECE_OVERLAP = 0.02;

/** 糸の道筋のうち、`path` の `index` 番目のマスを通る所。 */
export function describeLineConnectThreadPiece(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
  index: number,
): string {
  const inset = 0.5 - THREAD_PIECE_OVERLAP;
  return describeLineConnectThread(
    board,
    path.slice(Math.max(0, index - 1), index + 2),
    index === path.length - 1 ? 0 : inset,
    index === 0 ? 0 : inset,
  );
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

/** 角の弧を、この数の短い直線でなぞる。 */
const CORNER_SEGMENTS = 12;

function listCornerPoints(
  previous: LineConnectFigurePoint,
  corner: LineConnectFigurePoint,
  next: LineConnectFigurePoint,
): LineConnectFigurePoint[] {
  return Array.from({ length: CORNER_SEGMENTS + 1 }, (_, segment) => {
    const angle = (segment / CORNER_SEGMENTS) * (Math.PI / 2);
    const before = CORNER_RADIUS * (1 - Math.sin(angle));
    const after = CORNER_RADIUS * (1 - Math.cos(angle));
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
}

function listThreadPoints(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
): LineConnectFigurePoint[] {
  const points = path.map((cell) => getLineConnectCellCenter(board, cell));
  return points.flatMap(function listPoints(point, index) {
    const previous = points[index - 1];
    const next = points[index + 1];
    return previous === undefined || next === undefined
      ? [point]
      : isStraight(previous, next)
        ? []
        : listCornerPoints(previous, point, next);
  });
}

type ThreadSegment = {
  start: LineConnectFigurePoint;
  /** 道筋の始まりからの長さ。 */
  startsAt: number;
  length: number;
  /** 進む向き。長さ 1。 */
  along: LineConnectFigurePoint;
};

function listThreadSegments(
  points: readonly LineConnectFigurePoint[],
): ThreadSegment[] {
  const segments: ThreadSegment[] = [];
  let startsAt = 0;
  for (const [index, end] of points.slice(1).entries()) {
    const start = points[index]!;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    segments.push({
      start,
      startsAt,
      length,
      along: { x: (end.x - start.x) / length, y: (end.y - start.y) / length },
    });
    startsAt += length;
  }
  return segments;
}

type LineConnectStitchShape = {
  /** 隣の目との間隔。端から端まで余りなく並ぶように、わずかに伸び縮みする。 */
  interval: number;
  /** 1目が道筋に沿って進む長さ。間隔より長いほど寝て、隣の目と重なる。 */
  length: number;
  /** 道筋の中心から、目の端までの幅。 */
  reach: number;
};

/** 1目の曲がりを、この数の短い直線でなぞる。 */
const STITCH_SEGMENTS = 12;
/**
 * 綱のよりを真横から見た曲がりを、縁で頭打ちにする倍率。
 * 目の両端が、隣の目に届くまで縁に沿って寝るので、角の外側でも縁がささくれない。
 */
const EDGE_RUN_SCALE = 1.1;

/**
 * 道筋の片側から反対側へ寝て渡る、長い斜めの目を並べた縫い。目は道筋に沿って曲がる。
 * 道筋の順に1マスずつ現せるよう、`path` のマスごとに分けて返す。
 */
export function describeLineConnectStitches(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
  { interval, length, reach }: LineConnectStitchShape,
): string[] {
  const segments = listThreadSegments(listThreadPoints(board, path));
  const last = segments.at(-1)!;
  const threadLength = last.startsAt + last.length;
  const stitchCount = Math.round(threadLength / interval);
  const fittedInterval = threadLength / stitchCount;

  function describePoint(distance: number, side: number): string {
    const clamped = Math.min(Math.max(distance, 0), threadLength);
    const { start, startsAt, along } = segments.findLast(
      (segment) => segment.startsAt <= clamped,
    )!;
    const advanced = clamped - startsAt;
    const x = start.x + along.x * advanced - along.y * side * reach;
    const y = start.y + along.y * advanced + along.x * side * reach;
    return `${x.toFixed(3)} ${y.toFixed(3)}`;
  }

  function describeStitch(center: number): string {
    return Array.from({ length: STITCH_SEGMENTS + 1 }, (_, segment) => {
      const progress = (segment / STITCH_SEGMENTS) * 2 - 1;
      const side = Math.min(
        Math.max(Math.sin((progress * Math.PI) / 2) * EDGE_RUN_SCALE, -1),
        1,
      );
      return `${segment === 0 ? "M" : "L"}${describePoint(center + (progress * length) / 2, side)}`;
    }).join("");
  }

  const stitchesByCell = path.map(() => "");
  for (let index = 0; index < stitchCount; index += 1) {
    const cellIndex = Math.floor(((index + 0.5) / stitchCount) * path.length);
    stitchesByCell[cellIndex] += describeStitch((index + 0.5) * fittedInterval);
  }
  return stitchesByCell;
}
