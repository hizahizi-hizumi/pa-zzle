import { memo } from "react";

import {
  PLAY_LIFTED_SHADOW,
  playLiftedOutlineClassNames,
} from "@/components/play-part-styles";
import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  createStraightOutlinePath,
  PIECE_FACE_INSET_CELLS,
} from "@/games/packing-puzzle/ui/board/cell-outline";
import { cn } from "@/lib/utils";

type PackingPuzzlePieceFaceProps = {
  shape: PackingPuzzleShape;
  cellPx: number;
  lifted?: boolean;
  /** 外接する四角の空いた所ではなく、ピースの上だけで押させる。 */
  pressableByShape?: boolean;
};

/** 濃いピースの隣でも背景の上でも見えるよう、濃い線の内側に明るい線を重ねる。 */
const focusRings = [
  { className: "stroke-ring", widthCells: 0.22 },
  { className: "stroke-play-touch", widthCells: 0.12 },
] as const;

function PackingPuzzlePieceFaceArt({
  shape: { rowCount, columnCount, cells },
  cellPx,
  lifted = false,
  pressableByShape = false,
}: PackingPuzzlePieceFaceProps) {
  const outlinePath = createStraightOutlinePath(cells, PIECE_FACE_INSET_CELLS);
  return (
    <svg
      aria-hidden="true"
      className="block overflow-visible"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
      style={lifted ? { filter: PLAY_LIFTED_SHADOW } : undefined}
    >
      <g className="pointer-events-none hidden group-focus-visible/piece:inline">
        {focusRings.map(({ className, widthCells }) => (
          <path
            key={className}
            d={outlinePath}
            className={cn("fill-none", className)}
            strokeWidth={widthCells}
          />
        ))}
      </g>
      <path
        d={outlinePath}
        data-piece-face=""
        className={cn(
          "fill-play-own",
          lifted && playLiftedOutlineClassNames.onDarkFace,
          pressableByShape && "pointer-events-auto",
        )}
      />
    </svg>
  );
}

export const PackingPuzzlePieceFace = memo(PackingPuzzlePieceFaceArt);
