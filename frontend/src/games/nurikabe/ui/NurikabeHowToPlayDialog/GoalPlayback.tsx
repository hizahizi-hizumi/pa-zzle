import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import {
  createInitialNurikabeBoard,
  type NurikabeBoard,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";
import { createNurikabeCellViews } from "@/games/nurikabe/session/session";
import { goalRows } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { getNurikabeGoalCellStyle } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/HowToPlayFigure";

const { clueGrid, board: goalBoard } = parseNurikabePosition(goalRows);

const goalSizeStyle = getNurikabeGoalCellStyle(clueGrid.width);

function renderBoard(board: NurikabeBoard, solved: boolean) {
  return (
    <div role="img" aria-label="ゴールの盤面" className="p-2">
      <HowToPlayFigure
        width={board.width}
        height={board.height}
        cells={createNurikabeCellViews(clueGrid, board)}
        size="goal"
        solved={solved}
      />
    </div>
  );
}

export function GoalPlayback() {
  return (
    <div style={goalSizeStyle}>
      <HowToPlayGoalCrossFade
        start={renderBoard(createInitialNurikabeBoard(clueGrid), false)}
        goal={renderBoard(goalBoard, true)}
        skipLabel="塗り終えた姿まで飛ばす"
      />
    </div>
  );
}
