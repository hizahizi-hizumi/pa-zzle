import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { MAKE_24_BOARD_HEIGHT } from "@/games/make-24/ui/board/board-geometry";

/** 例と図の盤面の幅。 */
export const exampleBoardClassName = "w-72";

export const GOAL_GROUND_PADDING_PX = 12;

const goalFrameHeightPx =
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX + GOAL_GROUND_PADDING_PX * 2;
const widthPerHeight = 100 / MAKE_24_BOARD_HEIGHT;

const availableWidth = `100cqw - ${GOAL_GROUND_PADDING_PX * 2}px`;

export const goalBoardWidthClassName =
  "w-(--make-24-goal-board-narrow) lg:w-(--make-24-goal-board-wide)";

/** 狭い画面では最初のルールの見出しが、広い画面では盤面の下のボタンが、画面に収まる大きさ。 */
export const goalBoardStyle = {
  "--make-24-goal-board-narrow": `min(${availableWidth}, max(16rem, var(--how-to-play-goal-board-max, 0px) * ${widthPerHeight}), 18rem)`,
  "--make-24-goal-board-wide": `min(${availableWidth}, (100cqh - ${goalFrameHeightPx}px - var(--how-to-play-goal-below, 0px)) * ${widthPerHeight}, 22rem)`,
} as CSSProperties;
