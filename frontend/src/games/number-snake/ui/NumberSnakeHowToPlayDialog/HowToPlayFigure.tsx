import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import type { NumberSnakeFigure } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

type HowToPlayFigureProps = {
  figure: NumberSnakeFigure;
  /** `goal` は置き場所に合わせて大きさを決め、`example` はマスの大きさをそろえる。 */
  size: "goal" | "example";
  label: string;
};

const EXAMPLE_CELL_PX = 44;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

function ignorePress() {}

export function HowToPlayFigure({ figure, size, label }: HowToPlayFigureProps) {
  const { board, numbers } = figure;
  return (
    <div
      role="img"
      aria-label={label}
      className="aspect-square shrink-0"
      style={{
        width:
          size === "goal"
            ? goalBoardWidth
            : `${board.size * EXAMPLE_CELL_PX}px`,
      }}
    >
      <div aria-hidden="true" inert className="size-full">
        <NumberSnakeBoard
          board={board}
          numbers={numbers}
          interactionDisabled
          onPressCell={ignorePress}
        />
      </div>
    </div>
  );
}
