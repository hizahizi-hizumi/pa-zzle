import type { CSSProperties } from "react";

import { inspectPearlLoopBoard } from "@/games/pearl-loop/puzzle/rules";
import {
  BOARD_MARGIN,
  getBoardAspectRatio,
} from "@/games/pearl-loop/ui/board/board-geometry";
import { PearlLoopBoard } from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import type { PearlLoopFigureState } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";

type HowToPlayFigureProps = {
  figure: PearlLoopFigureState;
  size: "goal" | "example";
  /** 読み上げでは、この名前の1枚の絵として伝える。 */
  label: string;
  solved?: boolean;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

const cellSidePxBySize = { goal: 52, example: 36 } as const satisfies Record<
  HowToPlayFigureProps["size"],
  number
>;

function ignoreFigureOperation() {}

export function HowToPlayFigure({
  figure: { board, edgeStates },
  size,
  label,
  solved = false,
  clearing = false,
  onClearAnimationComplete = ignoreFigureOperation,
}: HowToPlayFigureProps) {
  const style: CSSProperties = {
    width: (board.columns + BOARD_MARGIN * 2) * cellSidePxBySize[size],
    aspectRatio: getBoardAspectRatio(board),
  };
  return (
    <div role="img" aria-label={label} className="shrink-0" style={style}>
      <div aria-hidden="true" inert className="size-full">
        <PearlLoopBoard
          board={board}
          edgeStates={edgeStates}
          status={inspectPearlLoopBoard(board, edgeStates)}
          solved={solved}
          clearing={clearing}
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
