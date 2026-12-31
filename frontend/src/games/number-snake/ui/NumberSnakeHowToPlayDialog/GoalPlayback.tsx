import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import {
  createGoalFigure,
  goalPlacementCount,
} from "@/games/number-snake/tutorial/figure-boards";
import { GoalFigure } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/GoalPlayback/GoalFigure";

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={<GoalFigure figure={createGoalFigure(0)} />}
      goal={<GoalFigure figure={createGoalFigure(goalPlacementCount)} />}
      skipLabel="つなぎ終えた姿まで飛ばす"
    />
  );
}
