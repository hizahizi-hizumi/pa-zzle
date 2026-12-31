import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { SkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import { SkyscrapersBoard } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import {
  goalCity,
  goalStartCity,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(100cqw, 24rem, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

const scene = getPlaySceneAttributes(skyscrapersGroundDesign);

function ignoreOperation(): void {}

function renderBoard(city: SkyscrapersCityView, completed: boolean) {
  return (
    <div
      {...scene}
      role="img"
      aria-label="ゴールの盤面"
      className="aspect-square p-2"
      style={{ ...scene.style, width: goalBoardWidth }}
    >
      <div aria-hidden="true" inert className="size-full">
        <BoardClearAnimation
          active={false}
          cleared={completed}
          onComplete={ignoreOperation}
        >
          <SkyscrapersBoard
            city={city}
            selectedCellIndex={null}
            interactionDisabled
            completed={completed}
            onSelectCell={ignoreOperation}
            onViewFrom={ignoreOperation}
          />
        </BoardClearAnimation>
      </div>
    </div>
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(goalStartCity, false)}
      goal={renderBoard(goalCity, true)}
      skipLabel="街ができた姿まで飛ばす"
    />
  );
}
