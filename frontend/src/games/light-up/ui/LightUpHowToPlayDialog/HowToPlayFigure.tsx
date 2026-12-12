import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import type { LightUpFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

type HowToPlayFigureProps = {
  figure: LightUpFigure;
  /** `goal` は置き場所に合わせて大きさを決め、`example` はマスの大きさをそろえる。 */
  size: "goal" | "example";
  label: string;
};

const exampleCellPx = 36;

/** 広い画面では、見せ直すボタンの段と遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

function ignorePress() {}

/** 遊び方の図。本番の盤面部品を、操作を受け付けない盤面として描き、読み上げでは1枚の絵として伝える。 */
export function HowToPlayFigure({ figure, size, label }: HowToPlayFigureProps) {
  const style: CSSProperties = {
    width:
      size === "goal" ? goalBoardWidth : `${figure.size * exampleCellPx + 4}px`,
  };
  return (
    <div
      role="img"
      aria-label={label}
      className="aspect-square shrink-0"
      style={style}
    >
      <div aria-hidden="true" inert className="size-full">
        <LightUpBoard
          size={figure.size}
          cells={figure.cells}
          interactionDisabled
          onCycleCell={ignorePress}
          onPlaceCell={ignorePress}
        />
      </div>
    </div>
  );
}
