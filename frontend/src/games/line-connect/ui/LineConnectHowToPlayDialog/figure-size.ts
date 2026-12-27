import type { CSSProperties } from "react";

import {
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";

// Tailwind が動的に組み立てたクラス名を拾えないため、値をリテラルで書く。
export const lineConnectFigureCellClassNames = {
  // 3マス幅の例を2つ並べても、狭い画面の面に収まる大きさ。
  example:
    "[--line-connect-figure-cell:min(calc((100vw-112px)/6),calc((100svh-100px)/8),56px)] lg:[--line-connect-figure-cell:56px]",
  // 2マス幅の盤面を3つと、間の矢印2つを横に並べる。
  flowFrame:
    "[--line-connect-figure-cell:min(calc((100vw-112px)/6),56px,calc((100cqw-124px)/6))] lg:[--line-connect-figure-cell:min(56px,calc((100cqw-124px)/6))]",
} as const;

export function getLineConnectFigureCellBoxStyle(
  board: LineConnectBoard,
  cell: number,
): CSSProperties {
  const { row, column } = getLineConnectCellPosition(board, cell);
  return {
    left: `calc(var(--line-connect-figure-cell) * ${column})`,
    top: `calc(var(--line-connect-figure-cell) * ${row})`,
    width: "var(--line-connect-figure-cell)",
    height: "var(--line-connect-figure-cell)",
  };
}

/** 隣り合う2マスを囲む箱。 */
export function getLineConnectFigureTraceBoxStyle(
  board: LineConnectBoard,
  from: number,
  to: number,
): CSSProperties {
  const start = getLineConnectCellPosition(board, from);
  const end = getLineConnectCellPosition(board, to);
  return {
    left: `calc(var(--line-connect-figure-cell) * ${Math.min(start.column, end.column)})`,
    top: `calc(var(--line-connect-figure-cell) * ${Math.min(start.row, end.row)})`,
    width: `calc(var(--line-connect-figure-cell) * ${Math.abs(start.column - end.column) + 1})`,
    height: `calc(var(--line-connect-figure-cell) * ${Math.abs(start.row - end.row) + 1})`,
  };
}

export function getLineConnectFigureStyle({
  width,
  height,
}: Pick<LineConnectBoard, "width" | "height">): CSSProperties {
  return {
    width: `calc(var(--line-connect-figure-cell) * ${width})`,
    height: `calc(var(--line-connect-figure-cell) * ${height})`,
  };
}
