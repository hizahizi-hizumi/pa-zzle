import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import {
  SOLITAIRE_CARD_ASPECT_RATIO,
  SOLITAIRE_TIGHT_CARD_OFFSET_RATIO,
} from "@/games/solitaire/ui/board/board-geometry";
import { SOLITAIRE_CARD_LIFT_RATIO } from "@/games/solitaire/ui/board/held-cards";
import { goalFigure } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import { SOLITAIRE_GROUND_EDGE_GAP_PX } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/ground-edge-gap";

export type SolitaireFigureCardSize = "example" | "goal" | "flowFrame";

const exampleCardWidth =
  "[--solitaire-example-card:--spacing(11)] lg:[--solitaire-example-card:--spacing(18)]";

const goalHeightRatio =
  SOLITAIRE_CARD_ASPECT_RATIO *
    (2 +
      (goalFigure.columnCardCapacity - 1) * SOLITAIRE_TIGHT_CARD_OFFSET_RATIO) +
  SOLITAIRE_CARD_LIFT_RATIO * 2;

// ゴール幅の32pxは6つの間隔と地の左右余白、高さの16pxは段間。流れ図の42pxは姿間・山間・地の余白、2.625remは矢印の列の幅。
const figureCardWidths = {
  example: "var(--solitaire-example-card)",
  goal: `min(calc((100cqw - 32px) / 7), calc((min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${16 + SOLITAIRE_GROUND_EDGE_GAP_PX * 2}px) / ${goalHeightRatio}))`,
  flowFrame:
    "min(var(--solitaire-example-card), calc((100cqw - 2.625rem - 42px) / 4))",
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
