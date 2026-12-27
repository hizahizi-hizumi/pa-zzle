import { memo, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import type { PiecePlacement } from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  createStraightOutlinePath,
  PIECE_FACE_INSET_CELLS,
} from "@/games/packing-puzzle/ui/board/cell-outline";
import { RETURN_MS } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/place-timing";
import { cn } from "@/lib/utils";

type PackingPuzzleTraceProps = {
  shape: PackingPuzzleShape;
  /** 手元での場所と大きさ。 */
  placement: PiecePlacement;
  /** ピースが手元を離れている。 */
  shown: boolean;
};

/** ピースを取った所に残る、ピースの形のへこみ。 */
function PackingPuzzleTraceArt({
  shape: { rowCount, columnCount, cells },
  placement: { x, y, cellPx },
  shown,
}: PackingPuzzleTraceProps) {
  const filterId = `packing-trace-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      aria-hidden="true"
      data-trace={shown ? "" : undefined}
      className={cn(
        "pointer-events-none absolute overflow-visible transition-opacity duration-0",
        !shown && "opacity-0",
      )}
      style={{
        left: x,
        top: y,
        width: columnCount * cellPx,
        height: rowCount * cellPx,
        // 戻るピースが着いて覆うまで残す。
        transitionDelay: shown ? undefined : `${RETURN_MS}ms`,
      }}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <PlayRecessFilter
        id={filterId}
        depth="shallow"
        unitsPerPixel={1 / cellPx}
      />
      <path
        d={createStraightOutlinePath(cells, PIECE_FACE_INSET_CELLS)}
        filter={`url(#${filterId})`}
        className="fill-play-recess"
      />
    </svg>
  );
}

export const PackingPuzzleTrace = memo(PackingPuzzleTraceArt);
