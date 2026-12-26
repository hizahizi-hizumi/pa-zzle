import { getBoardLineUnit } from "@/games/board-line-unit";
import { lineConnectWidthRange } from "@/games/line-connect/problem/problem";
import {
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";

/** 図の座標。盤面の左上を原点に、マス幅を 1 とする。 */
export type LineConnectFigurePoint = { x: number; y: number };

/** 布の縁が盤面の外へ出る幅。`getLineConnectClothUnit` の倍数。 */
const CLOTH_MARGIN_UNITS = 7;

/** 線の太さと余白の単位。 */
export function getLineConnectClothUnit({
  width,
}: Pick<LineConnectBoard, "width">): number {
  return getBoardLineUnit({
    columnCount: width,
    minimumColumnCount: lineConnectWidthRange.minimum,
    marginUnits: CLOTH_MARGIN_UNITS,
  });
}

/** 布の縁が盤面の外へ出る幅。 */
export function getLineConnectClothMargin(
  board: Pick<LineConnectBoard, "width">,
): number {
  return getLineConnectClothUnit(board) * CLOTH_MARGIN_UNITS;
}

export const LINE_CONNECT_LOOSE_THREAD_WIDTH = 0.17;

export const LINE_CONNECT_TIGHT_THREAD_WIDTH = 0.27;

/** 糸が曲がるマスで、中心の手前と先のこの長さを曲線で丸める。 */
const CORNER_REACH = 0.3;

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

function formatPoint({ x, y }: LineConnectFigurePoint): string {
  return `${Number(x.toFixed(3))} ${Number(y.toFixed(3))}`;
}

/** `from` から `toward` へ、マス幅の `distance` 倍だけ進んだ所。負なら反対へ進む。 */
function advance(
  from: LineConnectFigurePoint,
  toward: LineConnectFigurePoint,
  distance: number,
): LineConnectFigurePoint {
  return {
    x: from.x + (toward.x - from.x) * distance,
    y: from.y + (toward.y - from.y) * distance,
  };
}

function describeCorner(
  previous: LineConnectFigurePoint,
  corner: LineConnectFigurePoint,
  next: LineConnectFigurePoint,
): string {
  if (isStraight(previous, next)) {
    return "";
  }
  const start = formatPoint(advance(corner, previous, CORNER_REACH));
  const end = formatPoint(advance(corner, next, CORNER_REACH));
  return `L${start}Q${formatPoint(corner)} ${end}`;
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

/** 並縫いの1目の、中央から端までの長さ。丸い端は含めない。 */
const RUNNING_STITCH_REACH = 0.09;
/** 曲がるマスの目の、マスの中心から端までの長さ。角を丸めて縮む分だけ伸ばし、まっすぐな目と長さをそろえる。 */
const CORNER_STITCH_REACH = 0.12;

/**
 * マスのまん中とマスの境に1目ずつ置く、間の空いた並縫い。
 * `held` なら、最後のマスを針に譲り、その手前の境で終える。
 */
export function describeLineConnectRunningStitches(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
  { held = false }: { held?: boolean } = {},
): string {
  const points = path.map((cell) => getLineConnectCellCenter(board, cell));
  return points
    .map(function describeCell(point, index) {
      const previous = points[index - 1];
      const next = points[index + 1];
      const isLast = next === undefined;
      const isCorner =
        previous !== undefined && !isLast && !isStraight(previous, next);
      const reach = isCorner ? CORNER_STITCH_REACH : RUNNING_STITCH_REACH;
      const start = advance(
        point,
        previous ?? next ?? point,
        previous === undefined ? -reach : reach,
      );
      const end = advance(
        point,
        next ?? previous ?? point,
        isLast ? -reach : reach,
      );
      const centerStitch =
        held && isLast
          ? ""
          : `M${formatPoint(start)}${isCorner ? `Q${formatPoint(point)} ` : "L"}${formatPoint(end)}`;
      if (isLast) {
        return centerStitch;
      }
      const isHeldBorder = held && index === points.length - 2;
      const borderEnd = 0.5 + (isHeldBorder ? 0 : RUNNING_STITCH_REACH);
      return `${centerStitch}M${formatPoint(advance(point, next, 0.5 - RUNNING_STITCH_REACH))}L${formatPoint(advance(point, next, borderEnd))}`;
    })
    .join("");
}

/** 締まった線の、隣り合う目の境の傾き。線に沿ってずれる長さを、中心から端までで表す。 */
const SEAM_LEAN = LINE_CONNECT_TIGHT_THREAD_WIDTH * 0.3;
const SEAM_REACH = LINE_CONNECT_TIGHT_THREAD_WIDTH / 2;
/** 曲がるマスで、角を丸めた線の中心が、マスの中心から内側へ寄る横と縦の長さ。 */
const CORNER_SEAM_SHIFT = CORNER_REACH / 4;

/**
 * 締まった線に並ぶ、斜めの目の境。まっすぐな所には等しい間隔で、曲がり角には斜めに1本だけ置く。
 * 道筋の順に1マスずつ現せるよう、`path` のマスごとに分けて返す。
 */
export function describeLineConnectSeams(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
): string[] {
  const points = path.map((cell) => getLineConnectCellCenter(board, cell));

  function describeSeam(
    { x, y }: LineConnectFigurePoint,
    reachX: number,
    reachY: number,
  ): string {
    return `M${formatPoint({ x: x - reachX, y: y - reachY })}L${formatPoint({ x: x + reachX, y: y + reachY })}`;
  }

  return points.map(function describeCell(point, index) {
    const previous = points[index - 1];
    const next = points[index + 1];

    function describeSeamToward(
      neighbor: LineConnectFigurePoint,
      distance: number,
    ): string {
      const along = Math.abs(neighbor.x - point.x);
      const across = Math.abs(neighbor.y - point.y);
      return describeSeam(
        advance(point, neighbor, distance),
        across * SEAM_REACH + along * SEAM_LEAN,
        along * SEAM_REACH + across * SEAM_LEAN,
      );
    }

    const borderSeam = next === undefined ? "" : describeSeamToward(next, 0.5);
    if (previous === undefined || next === undefined) {
      return borderSeam;
    }
    if (isStraight(previous, next)) {
      return [
        describeSeamToward(previous, 0.25),
        describeSeamToward(next, 0),
        describeSeamToward(next, 0.25),
        borderSeam,
      ].join("");
    }
    const inwardX = previous.x + next.x - point.x * 2;
    const inwardY = previous.y + next.y - point.y * 2;
    const reach = SEAM_REACH * Math.SQRT1_2;
    return (
      describeSeam(
        {
          x: point.x + inwardX * CORNER_SEAM_SHIFT,
          y: point.y + inwardY * CORNER_SEAM_SHIFT,
        },
        inwardX * reach,
        inwardY * reach,
      ) + borderSeam
    );
  });
}
