import type { CSSProperties } from "react";

import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import {
  BOARD_MARGIN,
  getBoardAspectRatio,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";
import type { LoopPuzzleFigureState } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";

type HowToPlayFigureProps = {
  figure: LoopPuzzleFigureState;
  size: "goal" | "example";
  /** 読み上げでは、この名前の1枚の絵として伝える。 */
  label: string;
  solved?: boolean;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

const EXAMPLE_DOT_SPACING_PX = 38;
const GOAL_DOT_SPACING_PX = 60;

function ignoreFigureOperation() {}

export function HowToPlayFigure({
  figure: { board, edgeStates },
  size,
  label,
  solved = false,
  clearing = false,
  onClearAnimationComplete = ignoreFigureOperation,
}: HowToPlayFigureProps) {
  const spacing =
    size === "goal" ? GOAL_DOT_SPACING_PX : EXAMPLE_DOT_SPACING_PX;
  const style: CSSProperties = {
    width: (board.columns + BOARD_MARGIN * 2) * spacing,
    aspectRatio: getBoardAspectRatio(board),
  };
  return (
    <div role="img" aria-label={label} className="shrink-0" style={style}>
      <div aria-hidden="true" inert className="size-full">
        <LoopPuzzleBoard
          board={board}
          edgeStates={edgeStates}
          status={inspectLoopPuzzleBoard(board, edgeStates)}
          solved={solved}
          clearing={clearing}
          interactionDisabled
          onCycleEdge={ignoreFigureOperation}
          onBeginStroke={ignoreFigureOperation}
          onMoveStroke={ignoreFigureOperation}
          onEndStroke={ignoreFigureOperation}
          onClearAnimationComplete={onClearAnimationComplete}
        />
      </div>
    </div>
  );
}
