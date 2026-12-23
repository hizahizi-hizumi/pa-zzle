import type { CSSProperties } from "react";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";

/** 盤面のうち、板のほかが取る幅（左右の余白・回数の欄・すき間）。 */
const BOARD_FRAME_WIDTH_PX = 83;
/** 盤面のうち、板のほかが取る高さ（上下の余白・知らせの欄・すき間）。 */
const BOARD_FRAME_HEIGHT_PX = 57;
const FLAPS_WIDTH_PER_FLAP_HEIGHT = 6.4;

export const wholeBoardRows = {
  firstRowIndex: 0,
  rowCount: KOTOBA_ATE_GUESS_LIMIT + 1,
  showsNotice: true,
} as const;

export const exampleFlapHeight = "2.375rem";

export const exampleFigureStyle = {
  width: "min(100cqw, 20.5rem)",
} as const satisfies CSSProperties;

export const goalFlapHeight = `min(3.25rem, (min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${BOARD_FRAME_WIDTH_PX}px) / ${FLAPS_WIDTH_PER_FLAP_HEIGHT}, (100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX + BOARD_FRAME_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) / ${wholeBoardRows.rowCount})`;
