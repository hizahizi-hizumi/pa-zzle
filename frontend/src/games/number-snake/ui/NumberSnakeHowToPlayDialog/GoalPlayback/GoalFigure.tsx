import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import type { NumberSnakeFigure } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";

type GoalFigureProps = {
  figure: NumberSnakeFigure;
};

const scene = getPlaySceneAttributes(numberSnakeGroundDesign);

/** 盤のまわりに見せる地の幅。 */
const GROUND_PADDING_PX = 8;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalFigureWidth = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

function ignorePress() {}

export function GoalFigure({ figure }: GoalFigureProps) {
  return (
    <div
      {...scene}
      role="img"
      aria-label="ゴールの盤面"
      className="aspect-square shrink-0 rounded-lg bg-play-ground"
      style={{
        ...scene.style,
        width: goalFigureWidth,
        padding: `${GROUND_PADDING_PX}px`,
      }}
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
