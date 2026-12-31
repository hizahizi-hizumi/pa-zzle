import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import {
  goalFigure,
  goalStartFigure,
  type TentsFigureState,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";

function renderBoard(figure: TentsFigureState, completed: boolean) {
  return (
    <HowToPlayFigure
      figure={figure}
      size="goal"
      lineNumbers="shown"
      label="ゴールの盤面"
      completed={completed}
    />
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(goalStartFigure, false)}
      goal={renderBoard(goalFigure, true)}
      skipLabel="全部張った姿まで飛ばす"
    />
  );
}
