import { inspectPearlLoopBoard } from "@/games/pearl-loop/puzzle/rules";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import type { PearlLoopGoalFigure } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import {
  getPearlLoopFigureBoxStyle,
  pearlLoopGoalCellClassName,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-size";
import { skyColors } from "@/games/pearl-loop/ui/sky-colors";
import { cn } from "@/lib/utils";

type HowToPlayFigureProps = {
  figure: PearlLoopGoalFigure;
  /** 読み上げでは、この名前の1枚の絵として伝える。 */
  label: string;
  stage: PearlLoopBoardStage;
  onClearAnimationComplete: () => void;
};

function ignoreFigureOperation() {}

export function HowToPlayFigure({
  figure: { board, edgeStates },
  label,
  stage,
  onClearAnimationComplete,
}: HowToPlayFigureProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("shrink-0", pearlLoopGoalCellClassName)}
      style={getPearlLoopFigureBoxStyle(board)}
    >
      <div
        aria-hidden="true"
        inert
        className="size-full rounded-md"
        style={{ backgroundColor: skyColors.sky }}
      >
        <PearlLoopBoard
          board={board}
          edgeStates={edgeStates}
          status={inspectPearlLoopBoard(board, edgeStates)}
          stage={stage}
          interactionDisabled
          onTapEdge={ignoreFigureOperation}
          onCycleEdge={ignoreFigureOperation}
          onBeginStroke={ignoreFigureOperation}
          onMoveStroke={ignoreFigureOperation}
          onEndStroke={ignoreFigureOperation}
          onCancelStroke={ignoreFigureOperation}
          onClearAnimationComplete={onClearAnimationComplete}
        />
      </div>
    </div>
  );
}
