import { playFigureProportions } from "@/components/play-figure-proportions";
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

/** 輪の太さの単位。 */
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

export const LINE_CONNECT_TIGHT_THREAD_WIDTH =
  playFigureProportions.drawnLineWidth;

/** つながっていない線の先端に残す輪の、輪の太さの中央までの半径。 */
export const LINE_CONNECT_TIP_RING_RADIUS = 0.1;

/** 完成した線の太さ。 */
export const LINE_CONNECT_SOLVED_THREAD_WIDTH =
  playFigureProportions.solvedLineWidth;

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

/**
 * マスの中心を結ぶ、途切れない1本の線の道筋。
 * `startGap` と `endGap` は、端をマスの中心の手前で止める長さ。
 */
export function describeLineConnectThread(
  board: Pick<LineConnectBoard, "width">,
  path: readonly number[],
  { startGap = 0, endGap = 0 }: { startGap?: number; endGap?: number } = {},
): string {
  const points = path.map((cell) => getLineConnectCellCenter(board, cell));
  return points
    .map(function describePoint(point, index) {
      if (index === 0) {
        return `M${formatPoint(advance(point, points[1] ?? point, startGap))}`;
      }
      const gap = index === points.length - 1 ? endGap : 0;
      return `L${formatPoint(advance(point, points[index - 1]!, gap))}`;
    })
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
