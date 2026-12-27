import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import { getBoardAspectRatio } from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";
import type { LoopPuzzleFigureState } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import {
  type FigureSize,
  GOAL_PANEL_PADDING_PX,
  getBoardWidth,
  spacingClassNames,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-size";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { cn } from "@/lib/utils";

const playScene = getPlaySceneAttributes(loopPuzzleGroundDesign);

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段と、盤面を載せる面の余白を、置き場所の高さから除く。 */
const goalHeightMax = `(100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px) - ${GOAL_PANEL_PADDING_PX * 2}px)`;

type HowToPlayFigureProps = {
  figure: LoopPuzzleFigureState;
  size: FigureSize;
  /** 読み上げでは、この名前の1枚の絵として伝える。 */
  label: string;
  solved?: boolean;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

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
    ...playScene.style,
    width:
      size === "goal"
        ? `min(100cqw - ${GOAL_PANEL_PADDING_PX * 2}px, var(--how-to-play-goal-board-max, 100cqw), ${goalHeightMax} * ${getBoardAspectRatio(board)}, ${getBoardWidth(board.columns)})`
        : getBoardWidth(board.columns),
    aspectRatio: getBoardAspectRatio(board),
  };
  return (
    <div
      {...playScene}
      role="img"
      aria-label={label}
      className={cn("shrink-0", spacingClassNames[size])}
      style={style}
    >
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
