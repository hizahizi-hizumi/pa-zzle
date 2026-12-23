import type { CSSProperties } from "react";

import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

type BoardShape = Pick<ShikakuBoard, "rows" | "columns">;

export type ClientPoint = { clientX: number; clientY: number };

export type ClientBounds = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** SVG の座標での1マスの辺の長さ。 */
export const CELL_UNIT = 100;

/** 境目を行き来する指で囲む範囲がちらつかないよう、今のマスの外へこの幅（マスの辺に対する比）だけ出るまで移らない。 */
export const CELL_SWITCH_INSET = 0.15;

/** 盤のまわりの紙と箱の縁の幅。 */
export const BOARD_RIM_PX = 10;

export const COUNT_TAG_WIDTH_PX = 72;
export const COUNT_TAG_HEIGHT_PX = 28;
const COUNT_TAG_GAP_PX = 6;
/** なぞっている指に札が隠れない、指先と札の間。 */
export const COUNT_TAG_FINGER_CLEARANCE_PX = 56;

function findTracedPosition(
  position: number,
  side: number,
  current: number | null,
): number {
  if (
    current !== null &&
    position > current - CELL_SWITCH_INSET &&
    position < current + 1 + CELL_SWITCH_INSET
  ) {
    return current;
  }
  return Math.min(side - 1, Math.max(0, Math.floor(position)));
}

/** 盤の外の点には、いちばん近い端のマスを返す。なぞり始めの `currentCellIndex` は `null`。 */
export function findTracedCellIndex(
  { rows, columns }: BoardShape,
  bounds: ClientBounds,
  { clientX, clientY }: ClientPoint,
  currentCellIndex: number | null,
): number {
  const row = findTracedPosition(
    ((clientY - bounds.top) / bounds.height) * rows,
    rows,
    currentCellIndex === null ? null : Math.floor(currentCellIndex / columns),
  );
  const column = findTracedPosition(
    ((clientX - bounds.left) / bounds.width) * columns,
    columns,
    currentCellIndex === null ? null : currentCellIndex % columns,
  );
  return row * columns + column;
}

export function getRectangleBoxStyle(
  { rows, columns }: BoardShape,
  { top, left, height, width }: ShikakuRectangle,
): CSSProperties {
  return {
    top: `${(top / rows) * 100}%`,
    left: `${(left / columns) * 100}%`,
    height: `${(height / rows) * 100}%`,
    width: `${(width / columns) * 100}%`,
  };
}

/** どの四角も盤面と同じ座標で描き、切っても数字と溝の位置が動かないようにする。 */
export function getRectangleViewBox({
  top,
  left,
  height,
  width,
}: ShikakuRectangle): string {
  return [left, top, width, height].map((side) => side * CELL_UNIT).join(" ");
}

export function getBoardWidthWithin(
  { rows, columns }: BoardShape,
  { width, height }: { width: string; height: string },
): string {
  return `min(${width}, calc((${height} - ${BOARD_RIM_PX * 2}px) * ${columns} / ${rows}))`;
}

export type CountTagPosition = { left: number; bottom: number };

/**
 * 囲んだマスの数の札を置く所。盤面の左上を原点とする px で、`bottom` は札の下端。
 * 四角の上の外に、指のマスから離して置く。盤面の上に離すだけの場所が無いときは、指から横へ離す。
 */
export function getCountTagPosition(
  { columns }: Pick<BoardShape, "columns">,
  { top, left, width }: ShikakuRectangle,
  fingerCellIndex: number,
  cellSide: number,
): CountTagPosition {
  const fingerRow = Math.floor(fingerCellIndex / columns);
  const fingerColumn = fingerCellIndex % columns;
  const reach = CELL_SWITCH_INSET * cellSide;
  const fingerTop = fingerRow * cellSide - reach;
  const highestBottom = -COUNT_TAG_GAP_PX;
  const bottom = Math.max(
    highestBottom,
    Math.min(
      top * cellSide - COUNT_TAG_GAP_PX,
      fingerTop - COUNT_TAG_FINGER_CLEARANCE_PX,
    ),
  );
  const maximumLeft = columns * cellSide - COUNT_TAG_WIDTH_PX;
  const centeredLeft = Math.min(
    maximumLeft,
    Math.max(0, (left + width / 2) * cellSide - COUNT_TAG_WIDTH_PX / 2),
  );

  const verticalClearance = fingerTop - bottom;
  if (verticalClearance >= COUNT_TAG_FINGER_CLEARANCE_PX) {
    return { left: centeredLeft, bottom };
  }

  const sideClearance = Math.sqrt(
    COUNT_TAG_FINGER_CLEARANCE_PX ** 2 - Math.max(0, verticalClearance) ** 2,
  );
  const leftSide =
    fingerColumn * cellSide - reach - sideClearance - COUNT_TAG_WIDTH_PX;
  const rightSide = (fingerColumn + 1) * cellSide + reach + sideClearance;
  if (centeredLeft <= leftSide || centeredLeft >= rightSide) {
    return { left: centeredLeft, bottom };
  }
  const extendsRight = left === fingerColumn && width > 1;
  const fits = {
    left: leftSide >= 0,
    right: rightSide <= maximumLeft,
  };
  return {
    left: fits.right && (extendsRight || !fits.left) ? rightSide : leftSide,
    bottom,
  };
}
