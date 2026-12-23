import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import type { NumberSnakeFigure } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

type GoalFigureProps = {
  figure: NumberSnakeFigure;
};

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

function ignorePress() {}

export function GoalFigure({ figure }: GoalFigureProps) {
  return (
    <div
      role="img"
      aria-label="ゴールの盤面"
      className="aspect-square shrink-0"
      style={{ width: goalBoardWidth }}
    >
      <div aria-hidden="true" inert className="size-full">
        <NumberSnakeBoard
          board={figure.board}
          numbers={figure.numbers}
          interactionDisabled
          onPressCell={ignorePress}
        />
      </div>
    </div>
  );
}
