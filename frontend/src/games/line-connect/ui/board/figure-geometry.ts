import { getBoardLineUnit } from "@/games/board-line-unit";
import { lineConnectWidthRange } from "@/games/line-connect/problem/problem";
import {
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";

/** 図の座標。盤面の左上を原点に、マス幅を 1 とする。 */
export type LineConnectFigurePoint = { x: number; y: number };

/** 線の太さを決めるときに、盤の幅から除く長さ。`getLineConnectLineUnit` の倍数。 */
const RESERVED_UNITS = 7;

/** 輪や縁の太さの単位。 */
export function getLineConnectLineUnit({
  width,
}: Pick<LineConnectBoard, "width">): number {
  return getBoardLineUnit({
    columnCount: width,
    minimumColumnCount: lineConnectWidthRange.minimum,
    marginUnits: RESERVED_UNITS,
  });
}

export const LINE_CONNECT_LOOSE_THREAD_WIDTH = 0.06;

export const LINE_CONNECT_TIGHT_THREAD_WIDTH = 0.12;

/** 完成した線の太さ。 */
export const LINE_CONNECT_SOLVED_THREAD_WIDTH = 0.16;

/** 重ねた線の太さの差が段に見えない枚数。 */
const TIGHT_THREAD_LAYER_COUNT = 5;

/** つながった線を、細い方から順に重ねて描く太さ。先端を先細りにして、太さの変わり目を段に見せずに伸び縮みさせる。 */
export const lineConnectTightThreadLayerWidths: readonly number[] = Array.from(
  { length: TIGHT_THREAD_LAYER_COUNT },
  (_, layer) =>
    LINE_CONNECT_LOOSE_THREAD_WIDTH +
    ((LINE_CONNECT_TIGHT_THREAD_WIDTH - LINE_CONNECT_LOOSE_THREAD_WIDTH) *
      (layer + 1)) /
      TIGHT_THREAD_LAYER_COUNT,
);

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

/** マスの中心を結ぶ、途切れない1本の線の道筋。 */
export function describeLineConnectThread(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
): string {
  return path
    .map((cell) => formatPoint(getLineConnectCellCenter(board, cell)))
    .map((point, index) => `${index === 0 ? "M" : "L"}${point}`)
    .join("");
}

/** 点線の1つの、中央から端までの長さ。 */
const DASH_REACH = 0.13;

/**
 * マスのまん中とマスの境に1つずつ置く点線。
 * `held` なら、最後のマスを先端の印に譲り、その手前の境で終える。
 */
export function describeLineConnectDashes(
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
      const start = advance(
        point,
        previous ?? next ?? point,
        previous === undefined ? -DASH_REACH : DASH_REACH,
      );
      const end = advance(
        point,
        next ?? previous ?? point,
        isLast ? -DASH_REACH : DASH_REACH,
      );
      const centerDash =
        held && isLast
          ? ""
          : `M${formatPoint(start)}${isCorner ? `L${formatPoint(point)}` : ""}L${formatPoint(end)}`;
      if (isLast) {
        return centerDash;
      }
      const isHeldBorder = held && index === points.length - 2;
      const borderEnd = 0.5 + (isHeldBorder ? 0 : DASH_REACH);
      return `${centerDash}M${formatPoint(advance(point, next, 0.5 - DASH_REACH))}L${formatPoint(advance(point, next, borderEnd))}`;
    })
    .join("");
}
