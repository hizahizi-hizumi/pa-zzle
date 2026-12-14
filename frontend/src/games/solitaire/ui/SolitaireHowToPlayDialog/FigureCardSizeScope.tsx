import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import {
  SOLITAIRE_CARD_ASPECT_RATIO,
  SOLITAIRE_CARD_OFFSET_RATIO,
} from "@/games/solitaire/ui/board/board-geometry";
import { goalFigure } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";

export type SolitaireFigureCardSize = "example" | "goal" | "flowFrame";

const exampleCardWidth =
  "[--solitaire-example-card:--spacing(11)] lg:[--solitaire-example-card:--spacing(18)]";

const goalHeightRatio =
  SOLITAIRE_CARD_ASPECT_RATIO *
  (2 + (goalFigure.columnCardCapacity - 1) * SOLITAIRE_CARD_OFFSET_RATIO);

// ゴール幅の40pxは6つの間隔と地の左右余白、高さの24pxは段間と上下余白。流れ図の40pxは姿間・山間・地の余白、2.625remは矢印の列の幅。
const figureCardWidths = {
  example: "var(--solitaire-example-card)",
  goal: `min(calc((100cqw - 40px) / 7), calc((min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - 24px) / ${goalHeightRatio}))`,
  flowFrame:
    "min(var(--solitaire-example-card), calc((100cqw - 2.625rem - 40px) / 4))",
} as const satisfies Record<SolitaireFigureCardSize, string>;

type FigureCardSizeScopeProps = {
  size: SolitaireFigureCardSize;
  children: ReactNode;
};

export function FigureCardSizeScope({
  size,
  children,
}: FigureCardSizeScopeProps) {
  return (
    <div
      className={`contents ${exampleCardWidth}`}
      style={
        { "--solitaire-figure-card": figureCardWidths[size] } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
