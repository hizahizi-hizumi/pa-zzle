import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import {
  createGoalFigure,
  goalLineCount,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { GOAL_PANEL_PADDING_PX } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";

function renderBoard(drawnCount: number, solved: boolean) {
  return (
    <div style={{ padding: GOAL_PANEL_PADDING_PX }}>
      <HowToPlayFigure
        figure={createGoalFigure(drawnCount)}
        size="goal"
        label="ゴールの盤面"
        solved={solved}
      />
    </div>
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(0, false)}
      goal={renderBoard(goalLineCount, true)}
      skipLabel="輪ができた姿まで飛ばす"
    />
  );
}
