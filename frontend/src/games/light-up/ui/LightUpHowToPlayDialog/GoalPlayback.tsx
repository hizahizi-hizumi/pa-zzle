import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import {
  goalFigure,
  goalStartFigure,
  type LightUpFigureState,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";

function renderBoard(figure: LightUpFigureState, completed: boolean) {
  return (
    <HowToPlayFigure
      figure={figure}
      size="goal"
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
      skipLabel="映し終えた姿まで飛ばす"
    />
  );
}
