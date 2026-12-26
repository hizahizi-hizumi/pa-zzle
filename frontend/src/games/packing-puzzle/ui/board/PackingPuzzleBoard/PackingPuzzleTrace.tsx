import { memo, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import { createCookieOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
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

/** クッキーを取った所に残る、クッキーの形のへこみ。 */
function PackingPuzzleTraceArt({
  shape: { rowCount, columnCount, cells },
  x,
  y,
  cellPx,
  shown,
}: PackingPuzzleTraceProps) {
  const recessFilterId = `packing-trace-recess-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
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
      <PlayRecessFilter
        id={recessFilterId}
        depth="shallow"
        unitsPerPixel={1 / cellPx}
      />
      <path
        d={createCookieOutlinePath(cells)}
        className="fill-play-recess"
        filter={`url(#${recessFilterId})`}
      />
    </svg>
  );
}

export const PackingPuzzleTrace = memo(PackingPuzzleTraceArt);
