import { memo } from "react";

import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  COOKIE_CRINKLE_WIDTH_CELLS,
  COOKIE_EDGE_INSET_CELLS,
  createCrinkledOutlinePath,
} from "@/games/packing-puzzle/ui/board/cell-outline";
import { TRACE_HOLD_MS } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/place-timing";
import { cn } from "@/lib/utils";

type PackingPuzzleTraceProps = {
  shape: PackingPuzzleShape;
  x: number;
  y: number;
  cellPx: number;
  /** クッキーが手元を離れている。 */
  shown: boolean;
};

/** クッキーを取った天板の紙に残る焼き跡。 */
function PackingPuzzleTraceArt({
  shape: { rowCount, columnCount, cells },
  x,
  y,
  cellPx,
  shown,
}: PackingPuzzleTraceProps) {
  return (
    <svg
      aria-hidden="true"
      data-trace={shown ? "" : undefined}
      className={cn(
        "pointer-events-none absolute overflow-visible transition-opacity motion-reduce:transition-none",
        // 戻るクッキーが着いて覆うまで残す。
        shown ? "duration-0" : "opacity-0 duration-(--duration-fast)",
      )}
      style={{
        left: x,
        top: y,
        width: columnCount * cellPx,
        height: rowCount * cellPx,
        transitionDelay: shown ? undefined : `${TRACE_HOLD_MS}ms`,
      }}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <path
        d={createCrinkledOutlinePath(
          cells,
          COOKIE_EDGE_INSET_CELLS,
          COOKIE_CRINKLE_WIDTH_CELLS,
        )}
        fill="var(--packing-sheet-trace)"
      />
    </svg>
  );
}

export const PackingPuzzleTrace = memo(PackingPuzzleTraceArt);
