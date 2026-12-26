import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import type { BoardLayout } from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  createStraightOutlinePath,
  PIECE_FACE_INSET_CELLS,
} from "@/games/packing-puzzle/ui/board/cell-outline";
import { cn } from "@/lib/utils";

type LandingCueProps = {
  layout: BoardLayout;
  cells: readonly PackingPuzzleCell[];
  recallId: number | null;
};

/** 運ぶピースの着く所を、ピースと同じ形の1本の輪郭で囲む。 */
export function LandingCue({ layout, cells, recallId }: LandingCueProps) {
  const { x, y, cellPx } = layout.frame;
  const outline = createStraightOutlinePath(cells, PIECE_FACE_INSET_CELLS);
  return (
    <svg
      key={recallId}
      aria-hidden="true"
      data-landing-cue=""
      className={cn(
        "pointer-events-none absolute z-10 size-px overflow-visible fill-none [&_path]:[vector-effect:non-scaling-stroke]",
        recallId !== null &&
          "fade-in-0 animate-in duration-(--duration-slow) motion-reduce:animate-none",
      )}
      style={{ left: x, top: y }}
    >
      <g transform={`scale(${cellPx})`}>
        {/* 枠の底でもピースの上でも読めるよう、濃い線の下に明るい線を敷く。 */}
        <path d={outline} className="stroke-6 stroke-play-touch" />
        <path d={outline} className="stroke-2 stroke-play-given" />
      </g>
    </svg>
  );
}
