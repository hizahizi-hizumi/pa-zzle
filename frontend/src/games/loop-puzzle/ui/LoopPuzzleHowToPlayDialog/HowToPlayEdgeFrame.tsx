import type { CSSProperties } from "react";

import {
  BOARD_CORNER_RADIUS,
  BOARD_MARGIN,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import type { LoopPuzzleFigureState } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { spacingClassNames } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";
import { cn } from "@/lib/utils";

type HowToPlayEdgeFrameProps = {
  figure: LoopPuzzleFigureState;
  label: string;
  current: boolean;
};

/** 上の辺の両端の杭と、そのまわりの余白を収める縦横比。 */
const edgeFrameAspectRatio = (1 + BOARD_MARGIN * 2) / (BOARD_MARGIN * 2);

/** 1マスの盤面から、上の辺とその両端の杭だけを見せる。 */
export function HowToPlayEdgeFrame({
  figure,
  label,
  current,
}: HowToPlayEdgeFrameProps) {
  return (
    <span
      className={cn(
        "flex aspect-(--loop-puzzle-frame-ratio) items-start overflow-hidden rounded-[calc(var(--loop-puzzle-frame-radius)*var(--loop-puzzle-figure-spacing))] outline-2 outline-offset-2",
        spacingClassNames.frame,
        current ? "outline-foreground" : "outline-transparent",
      )}
      style={
        {
          "--loop-puzzle-frame-ratio": edgeFrameAspectRatio,
          "--loop-puzzle-frame-radius": BOARD_CORNER_RADIUS,
        } as CSSProperties
      }
    >
      <HowToPlayFigure figure={figure} size="frame" label={label} />
    </span>
  );
}
