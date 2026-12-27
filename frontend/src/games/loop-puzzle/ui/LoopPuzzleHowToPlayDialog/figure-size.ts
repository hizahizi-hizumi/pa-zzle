import { BOARD_MARGIN } from "@/games/loop-puzzle/ui/board/board-geometry";

export type FigureSize = "goal" | "example" | "frame";

/**
 * 点の間隔。`goal` は上限で、置き場所に収まる大きさまで縮む。
 * `example` は、狭い画面で横2マスの盤面を2つ並べて面に収め、ゴールの盤面に近づけた値。
 * `frame` は、狭い画面で3つを矢印とともに1行に収める値。
 */
export const spacingClassNames = {
  goal: "[--loop-puzzle-figure-spacing:60px] lg:[--loop-puzzle-figure-spacing:72px]",
  example:
    "[--loop-puzzle-figure-spacing:52px] lg:[--loop-puzzle-figure-spacing:60px]",
  frame:
    "[--loop-puzzle-figure-spacing:44px] lg:[--loop-puzzle-figure-spacing:60px]",
} as const satisfies Record<FigureSize, string>;

/** ゴールの盤面の端が白いページから見えるよう、盤面を載せる `play-ground` の面の余白。 */
export const GOAL_PANEL_PADDING_PX = 12;

export function getBoardWidth(columns: number): string {
  return `calc(${columns + BOARD_MARGIN * 2} * var(--loop-puzzle-figure-spacing))`;
}
