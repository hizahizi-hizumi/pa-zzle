import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  BOARD_RIM_PX,
  getBoardWidthWithin,
} from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import {
  goalBoard,
  goalSolved,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";

const playScene = getPlaySceneAttributes(shikakuGroundDesign);

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(${getBoardWidthWithin(goalBoard, {
  width: `min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${BOARD_RIM_PX * 2}px`,
  height: `100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)`,
})}, var(--shikaku-goal-cell-max, 100cqw) * ${goalBoard.columns})`;

function ignoreOperation() {}

function renderBoard(
  rectangles: readonly ShikakuDrawnRectangle[],
  completed: boolean,
) {
  return (
    <div
      {...playScene}
      role="img"
      aria-label="ゴールの盤面"
      // 盤面の端が読めるよう、白いページとの間に背景を見せる。
      className="lg:[--shikaku-goal-cell-max:64px]"
      style={{ ...playScene.style, padding: BOARD_RIM_PX }}
    >
      <div
        aria-hidden="true"
        inert
        style={{
          width: goalBoardWidth,
          aspectRatio: `${goalBoard.columns} / ${goalBoard.rows}`,
        }}
      >
        <ShikakuBoard
          board={goalBoard}
          rectangles={rectangles}
          interactionDisabled
          completed={completed}
          onDrawRectangle={ignoreOperation}
          onRemoveRectangle={ignoreOperation}
        />
      </div>
    </div>
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard([], false)}
      goal={renderBoard(goalSolved, true)}
      skipLabel="切り分け終えた姿まで飛ばす"
    />
  );
}
