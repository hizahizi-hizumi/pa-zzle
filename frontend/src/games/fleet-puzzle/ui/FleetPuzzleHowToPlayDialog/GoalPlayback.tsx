import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  goalFigure,
  goalMarks,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/goal-playback";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import { fleetPuzzleGroundDesign } from "@/games/fleet-puzzle/ui/fleet-puzzle-ground-design";

function renderBoard(marks: FleetPuzzleMarks, completed: boolean) {
  return (
    <div {...getPlaySceneAttributes(fleetPuzzleGroundDesign)} className="p-2">
      <HowToPlayFigure
        view={createFleetPuzzleBoardView(goalFigure.board, marks)}
        size="goal"
        clueBandShown
        fleetListShown
        label="ゴールの盤面"
        completed={completed}
      />
    </div>
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(goalFigure.marks, false)}
      goal={renderBoard(goalMarks, true)}
      skipLabel="全部見つけた姿まで飛ばす"
    />
  );
}
