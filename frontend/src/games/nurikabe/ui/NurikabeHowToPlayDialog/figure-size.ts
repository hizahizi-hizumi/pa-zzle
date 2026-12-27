import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";

export type HowToPlayFigureSize = "goal" | "example" | "inherited";

// Tailwind が動的に組み立てたクラス名を拾えないため、値をリテラルで書く。
export const nurikabeFigureCellClassNames = {
  goal: "",
  // 3列の例を2つ、間の 32px を挟んで横に並べる。
  example:
    "[--nurikabe-figure-cell:min(46px,calc((100cqw-32px)/6))] lg:[--nurikabe-figure-cell:56px]",
  inherited: "",
} as const satisfies Record<HowToPlayFigureSize, string>;

/** 2列のコマ3つと、3文字の操作の名前を添えた矢印2つを並べる。 */
export const nurikabeFlowFrameCellClassName =
  "[--nurikabe-figure-cell:min(40px,calc((100cqw-124px)/6))] lg:[--nurikabe-figure-cell:44px]";

/** ゴールの盤の周りに見せる地の幅（p-2）。 */
const GOAL_GROUND_PADDING_PX = 8;

export function getNurikabeGoalCellStyle(columnCount: number): CSSProperties {
  const groundPadding = GOAL_GROUND_PADDING_PX * 2;
  return {
    "--nurikabe-figure-cell": `calc(min(100cqw - ${groundPadding}px, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX + groundPadding}px - var(--how-to-play-goal-below, 0px)) / ${columnCount})`,
  } as CSSProperties;
}

export function getNurikabeFigureSpan(cellCount: number): string {
  return `calc(var(--nurikabe-figure-cell) * ${cellCount})`;
}
