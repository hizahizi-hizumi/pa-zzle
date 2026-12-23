import type { CSSProperties } from "react";

import { BOARD_MARGIN } from "@/games/loop-puzzle/ui/board/board-geometry";
import type { LoopPuzzleFigureState } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { spacingClassNames } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";
import { cn } from "@/lib/utils";

type HowToPlayEdgeFrameProps = {
  figure: LoopPuzzleFigureState;
  label: string;
  current: boolean;
};

/** 上の辺の両端の点と、そのまわりの余白を収める縦横比。 */
const edgeFrameAspectRatio = (1 + BOARD_MARGIN * 2) / (BOARD_MARGIN * 2);

/** 1マスの盤面から、上の辺とその両端の点だけを見せる。角の丸みは盤面の板に合わせる。 */
export function HowToPlayEdgeFrame({
  figure,
  label,
  current,
}: HowToPlayEdgeFrameProps) {
  return (
    <span
      className={cn(
        "flex aspect-(--loop-puzzle-frame-ratio) items-start overflow-hidden rounded-[calc(0.12*var(--loop-puzzle-figure-spacing))] outline-2 outline-offset-2",
        spacingClassNames.frame,
        current ? "outline-foreground" : "outline-transparent",
      )}
      style={
        {
          "--loop-puzzle-frame-ratio": edgeFrameAspectRatio,
        } as CSSProperties
      }
    >
      <HowToPlayFigure figure={figure} size="frame" label={label} />
    </span>
  );
}
