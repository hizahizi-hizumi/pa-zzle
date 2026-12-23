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

function clampToSide(value: number, side: number): number {
  return Math.min(side - 1, Math.max(0, Math.floor(value)));
}

/** 盤の外の点には、いちばん近い端のマスを返す。 */
export function findNearestCellIndex(
  { rows, columns }: BoardShape,
  bounds: ClientBounds,
  { clientX, clientY }: ClientPoint,
): number {
  const row = clampToSide(
    ((clientY - bounds.top) / bounds.height) * rows,
    rows,
  );
  const column = clampToSide(
    ((clientX - bounds.left) / bounds.width) * columns,
    columns,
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

export function getBoardWidthWithin(
  { rows, columns }: BoardShape,
  { width, height }: { width: string; height: string },
): string {
  return `min(${width}, calc(${height} * ${columns} / ${rows}))`;
}
