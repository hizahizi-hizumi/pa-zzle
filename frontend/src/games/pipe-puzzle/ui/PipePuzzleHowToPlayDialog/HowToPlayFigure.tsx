import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { PipePuzzleBoard } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard";
import type { PipePuzzleFigureState } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";
import { pipePuzzleGroundDesign } from "@/games/pipe-puzzle/ui/pipe-puzzle-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "goal";

type HowToPlayFigureProps = {
  figure: PipePuzzleFigureState;
  size: HowToPlayFigureSize;
  hintCellIndex?: number | null;
  solved?: boolean;
  /** 渡さなければ、押せない図として描く。 */
  onPressCell?: (cellIndex: number) => void;
  /** 盤面に重ねる演出で包む。盤面とそろうよう、背景の余白の内側で包む。 */
  renderAroundBoard?: (board: ReactNode) => ReactNode;
};

const GOAL_GROUND_PADDING_PX = 12;

const figureClassNames = {
  example:
    "[--pipe-puzzle-figure-cell:52px] lg:[--pipe-puzzle-figure-cell:64px]",
  // 広い画面では、マスを例のマスと同じ物に見える大きさまでにとどめる。
  goal: "box-content lg:[--pipe-puzzle-goal-cell-max:96px]",
} as const satisfies Record<HowToPlayFigureSize, string>;

/** ゴールの盤面は正方形なので、幅と高さのどちらも列の数から決める。 */
function getFigureStyle(
  size: HowToPlayFigureSize,
  columns: number,
): CSSProperties {
  return size === "goal"
    ? {
        width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px, ${columns} * var(--pipe-puzzle-goal-cell-max, 100cqw))`,
        padding: GOAL_GROUND_PADDING_PX,
      }
    : { width: `calc(${columns} * var(--pipe-puzzle-figure-cell))` };
}

function ignorePress() {}

export function HowToPlayFigure({
  figure,
  size,
  hintCellIndex = null,
  solved = false,
  onPressCell,
  renderAroundBoard = (board) => board,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(pipePuzzleGroundDesign);
  return (
    <div
      {...scene}
      className={cn("shrink-0", figureClassNames[size])}
      style={{ ...scene.style, ...getFigureStyle(size, figure.board.columns) }}
    >
      {renderAroundBoard(
        <PipePuzzleBoard
          board={figure.board}
          boardState={figure.boardState}
          interactionDisabled={onPressCell === undefined}
          solved={solved}
          allowsScroll
          cellOverlays={
            hintCellIndex === null
              ? undefined
              : new Map([
                  [
                    hintCellIndex,
                    <HowToPlayPressHint
                      key="hint"
                      frame="inside"
                      outline="square"
                      pointer="inside-corner"
                    />,
                  ],
                ])
          }
          onPressCell={onPressCell ?? ignorePress}
        />,
      )}
    </div>
  );
}
