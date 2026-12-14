import type { CSSProperties } from "react";

import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import { getIceFloorMazeBoardViewBox } from "@/games/ice-floor-maze/ui/board/board-geometry";

/** Tailwind の静的クラス検出のため、計算式を組み立てずクラス文字列に直接書く。 */
export const iceFloorMazeFigureCellClassNames = {
  example:
    "[--ice-floor-maze-figure-cell:min(calc(min(100vw-32px,max(100svh-24rem,70vw))/6.36),64px)] lg:[--ice-floor-maze-figure-cell:min(55px,calc((100dvh-300px)/6.36))]",
  flowFrame:
    "[--ice-floor-maze-figure-cell:min(calc(min(100vw-32px,max(100svh-24rem,70vw))/6.36),64px,calc((100cqw-116px)/10.08))] lg:[--ice-floor-maze-figure-cell:min(55px,calc((100dvh-300px)/6.36),calc((100cqw-116px)/10.08))]",
} as const;

export const iceFloorMazeGoalCellMaxClassName =
  "lg:[--ice-floor-maze-goal-cell-max:55px]";

export function getIceFloorMazeFigureSizeStyle(
  board: Pick<IceFloorMazeBoard, "width" | "height">,
): CSSProperties {
  const { width, height } = getIceFloorMazeBoardViewBox(board);
  return {
    width: `calc(var(--ice-floor-maze-figure-cell) * ${width})`,
    height: `calc(var(--ice-floor-maze-figure-cell) * ${height})`,
  };
}
