import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import type { TentsBoardView } from "@/games/tents/session/session";
import { getTentsBoardSpan } from "@/games/tents/ui/board/board-geometry";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";

type HowToPlayFigureProps = {
  board: TentsBoardView;
  /** `goal` は置き場所に合わせて大きさを決め、`example` はマスの大きさをそろえる。 */
  size: "goal" | "example";
  label: string;
  completed?: boolean;
};

const EXAMPLE_CELL_PX = 38;
const GOAL_CELL_MAXIMUM_PX = 64;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
function getGoalBoardWidth(size: number): string {
  return `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px), ${getTentsBoardSpan(size) * GOAL_CELL_MAXIMUM_PX}px)`;
}

function ignorePress() {}

export function HowToPlayFigure({
  board,
  size,
  label,
  completed = false,
}: HowToPlayFigureProps) {
  const style: CSSProperties = {
    width:
      size === "goal"
        ? getGoalBoardWidth(board.size)
        : `${getTentsBoardSpan(board.size) * EXAMPLE_CELL_PX}px`,
  };
  return (
    <div
      role="img"
      aria-label={label}
      className="aspect-square shrink-0"
      style={style}
    >
      <div aria-hidden="true" inert className="size-full">
        <TentsBoard
          board={board}
          completed={completed}
          interactionDisabled
          onCycleCell={ignorePress}
          onPlaceCell={ignorePress}
          onSweepGrass={ignorePress}
          onSweepEnd={ignorePress}
          onSweepCancel={ignorePress}
        />
      </div>
    </div>
  );
}
