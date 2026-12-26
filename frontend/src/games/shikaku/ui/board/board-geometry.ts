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

/** 盤面の外で、縁に置いた指を受ける所の幅。 */
export const BOARD_RIM_PX = 10;

const TOUCH_LOCK_MIN_PX = 44;

/** 数字の無い1マスに収まる、囲んだマスの数の札の一辺。 */
export const COUNT_TAG_SIDE_PX = 28;
const COUNT_TAG_BOARD_GAP_PX = 6;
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

/** 指のスクロールを止める所。マスが小さくても指で始められるよう、マスの中央から 44px 四方までは広げる。 */
export function getTouchLockStyle(
  { rows, columns }: BoardShape,
  cellIndex: number,
): CSSProperties {
  const row = Math.floor(cellIndex / columns);
  const column = cellIndex % columns;
  return {
    top: `${((row + 0.5) / rows) * 100}%`,
    left: `${((column + 0.5) / columns) * 100}%`,
    height: `max(${100 / rows}%, ${TOUCH_LOCK_MIN_PX}px)`,
    width: `max(${100 / columns}%, ${TOUCH_LOCK_MIN_PX}px)`,
  };
}

/** どの四角も盤面と同じ座標で描き、引いても数字の位置が動かないようにする。 */
export function getRectangleViewBox({
  top,
  left,
  height,
  width,
}: ShikakuRectangle): string {
  return [left, top, width, height].map((side) => side * CELL_UNIT).join(" ");
}

/** 隣り合う四角の境目が分かるように空ける、すき間の半分の幅。 */
export const FACE_INSET = 3.2;

/** 四角の面を塗る所。SVG の座標。 */
export function getRectangleFaceBox({
  top,
  left,
  height,
  width,
}: ShikakuRectangle) {
  return {
    x: left * CELL_UNIT + FACE_INSET,
    y: top * CELL_UNIT + FACE_INSET,
    width: width * CELL_UNIT - FACE_INSET * 2,
    height: height * CELL_UNIT - FACE_INSET * 2,
  };
}

/** 四角の中の、マスとマスの区切り。`inset` は、四角の縁から線の端までの長さ。 */
export function getInnerSeamPath(
  { top, left, height, width }: ShikakuRectangle,
  inset = 0,
): string {
  return [
    ...Array.from(
      { length: width - 1 },
      (_, index) =>
        `M${(left + index + 1) * CELL_UNIT} ${top * CELL_UNIT + inset}v${height * CELL_UNIT - inset * 2}`,
    ),
    ...Array.from(
      { length: height - 1 },
      (_, index) =>
        `M${left * CELL_UNIT + inset} ${(top + index + 1) * CELL_UNIT}h${width * CELL_UNIT - inset * 2}`,
    ),
  ].join("");
}

/** 四角がまだ覆っていないマスの区切り。覆ったマスどうしの間は、四角の間から切れ端が見えるので引かない。 */
export function getOpenSeamPath(
  { rows, columns }: BoardShape,
  coveredCells: Pick<ReadonlyMap<number, unknown>, "has">,
): string {
  return Array.from({ length: rows * columns }, (_, cellIndex) => {
    const row = Math.floor(cellIndex / columns);
    const column = cellIndex % columns;
    const right = (column + 1) * CELL_UNIT;
    const bottom = (row + 1) * CELL_UNIT;
    function hasOpenCell(neighborCellIndex: number): boolean {
      return !(
        coveredCells.has(cellIndex) && coveredCells.has(neighborCellIndex)
      );
    }
    return [
      column < columns - 1 && hasOpenCell(cellIndex + 1)
        ? `M${right} ${bottom - CELL_UNIT}v${CELL_UNIT}`
        : "",
      row < rows - 1 && hasOpenCell(cellIndex + columns)
        ? `M${right - CELL_UNIT} ${bottom}h${CELL_UNIT}`
        : "",
    ].join("");
  }).join("");
}

export function getBoardWidthWithin(
  { rows, columns }: BoardShape,
  { width, height }: { width: string; height: string },
): string {
  return `min(${width}, calc((${height} - ${BOARD_RIM_PX * 2}px) * ${columns} / ${rows}))`;
}

export type CountTagPosition = { left: number; top: number };

/** 指のマスの中と、隣へ移らずにいられる外側のうち、札にいちばん近い点と札の間。 */
export function getCountTagFingerClearance(
  { left, top }: CountTagPosition,
  { columns }: Pick<BoardShape, "columns">,
  fingerCellIndex: number,
  cellSide: number,
): number {
  const reach = CELL_SWITCH_INSET * cellSide;
  const fingerTop = Math.floor(fingerCellIndex / columns) * cellSide - reach;
  const fingerLeft = (fingerCellIndex % columns) * cellSide - reach;
  const fingerSide = cellSide + reach * 2;
  function getGap(tagStart: number, fingerStart: number): number {
    return Math.max(
      0,
      fingerStart - (tagStart + COUNT_TAG_SIDE_PX),
      tagStart - (fingerStart + fingerSide),
    );
  }
  return Math.hypot(getGap(left, fingerLeft), getGap(top, fingerTop));
}

/**
 * 囲んだマスの数の札を置く所。盤面の左上を原点とする px。
 * 四角より上の数字の無いマスか、盤面の上の外のうち、指から離れていて、四角の上の中央にいちばん近い所。
 * 盤面の上の外は横に広く空いているので、置く所は必ず見つかる。
 */
export function getCountTagPosition(
  { columns, clues }: Pick<ShikakuBoard, "columns" | "clues">,
  rectangle: ShikakuRectangle,
  fingerCellIndex: number,
  cellSide: number,
): CountTagPosition {
  const centering = (cellSide - COUNT_TAG_SIDE_PX) / 2;
  const cellPositions = clues.flatMap((clue, cellIndex) =>
    clue === null && cellIndex < rectangle.top * columns
      ? [
          {
            left: (cellIndex % columns) * cellSide + centering,
            top: Math.floor(cellIndex / columns) * cellSide + centering,
          },
        ]
      : [],
  );
  const outsidePositions = Array.from({ length: columns }, (_, column) => ({
    left: column * cellSide + centering,
    top: -COUNT_TAG_BOARD_GAP_PX - COUNT_TAG_SIDE_PX,
  }));
  const target = {
    left:
      (rectangle.left + rectangle.width / 2) * cellSide - COUNT_TAG_SIDE_PX / 2,
    top: (rectangle.top - 1) * cellSide + centering,
  };
  function getTargetDistance({ left, top }: CountTagPosition): number {
    return Math.hypot(left - target.left, top - target.top);
  }

  return [...cellPositions, ...outsidePositions]
    .filter(
      (position) =>
        getCountTagFingerClearance(
          position,
          { columns },
          fingerCellIndex,
          cellSide,
        ) >= COUNT_TAG_FINGER_CLEARANCE_PX,
    )
    .reduce(
      (nearest, position) =>
        getTargetDistance(position) < getTargetDistance(nearest)
          ? position
          : nearest,
      outsidePositions[
        fingerCellIndex % columns < columns / 2 ? columns - 1 : 0
      ]!,
    );
}
