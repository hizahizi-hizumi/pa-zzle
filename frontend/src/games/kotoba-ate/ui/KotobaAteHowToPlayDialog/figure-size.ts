import type { CSSProperties } from "react";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  BOARD_FRAME_WIDTH,
  FLAP_ASPECT_RATIO,
  getBoardFrameHeight,
} from "@/games/kotoba-ate/ui/board/board-frame";

export const wholeBoardRows = {
  firstRowIndex: 0,
  rowCount: KOTOBA_ATE_GUESS_LIMIT + 1,
  showsNotice: true,
} as const;

export const exampleFlapHeight = "2.375rem";

export const exampleFigureStyle = {
  width: "min(100cqw, 20.5rem)",
} as const satisfies CSSProperties;

export const goalFlapHeight = `min(3.25rem, (min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${BOARD_FRAME_WIDTH}) / ${KOTOBA_ATE_WORD_LENGTH * FLAP_ASPECT_RATIO}, (100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - ${getBoardFrameHeight(wholeBoardRows.rowCount, wholeBoardRows.showsNotice)} - var(--how-to-play-goal-below, 0px)) / ${wholeBoardRows.rowCount})`;
