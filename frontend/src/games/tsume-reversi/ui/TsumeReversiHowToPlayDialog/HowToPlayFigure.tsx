import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  TSUME_REVERSI_BOARD_SIZE,
  type TsumeReversiBoard as TsumeReversiBoardStones,
} from "@/games/tsume-reversi/puzzle/board";
import { TsumeReversiBoard } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard";
import { tsumeReversiGroundDesign } from "@/games/tsume-reversi/ui/tsume-reversi-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "goal";

type HowToPlayFigureProps = {
  board: TsumeReversiBoardStones;
  size: HowToPlayFigureSize;
  lastPlacedCellIndex?: number | null;
  hintCellIndex?: number | null;
  operation?: TsumeReversiOperation | null;
  /** 渡さなければ、押せない図として描く。 */
  onPressCell?: (cellIndex: number) => void;
};

const GOAL_GROUND_PADDING_PX = 12;

const figureClassNames = {
  example:
    "[--tsume-reversi-figure-cell:44px] lg:[--tsume-reversi-figure-cell:56px]",
  goal: "box-content lg:[--tsume-reversi-goal-cell-max:72px]",
} as const satisfies Record<HowToPlayFigureSize, string>;

const figureStyles = {
  example: {
    width: `calc(${TSUME_REVERSI_BOARD_SIZE} * var(--tsume-reversi-figure-cell))`,
  },
  goal: {
    width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px, ${TSUME_REVERSI_BOARD_SIZE} * var(--tsume-reversi-goal-cell-max, 100cqw))`,
    padding: GOAL_GROUND_PADDING_PX,
  },
} as const satisfies Record<HowToPlayFigureSize, CSSProperties>;

function ignorePress() {}

export function HowToPlayFigure({
  board,
  size,
  lastPlacedCellIndex = null,
  hintCellIndex = null,
  operation = null,
  onPressCell,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(tsumeReversiGroundDesign);
  return (
    <div
      {...scene}
      className={cn("shrink-0", figureClassNames[size])}
      style={{ ...scene.style, ...figureStyles[size] }}
    >
      <TsumeReversiBoard
        board={board}
        lastPlacedCellIndex={lastPlacedCellIndex}
        interactionDisabled={onPressCell === undefined}
        operation={operation}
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
      />
    </div>
  );
}
