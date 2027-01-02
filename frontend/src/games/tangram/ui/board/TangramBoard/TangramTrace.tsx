import { memo, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  createPieceFacePath,
  getHandCenter,
} from "@/games/tangram/ui/board/board-geometry";
import {
  REJECTION_HOLD_MS,
  RETURN_MS,
} from "@/games/tangram/ui/board/TangramBoard/motion-timing";
import { cn } from "@/lib/utils";

type TangramTraceProps = {
  layout: BoardLayout;
  pieceIndex: number;
  /** 今の向きの形。手元へ戻ると、この形で着く。 */
  shape: TangramPolygon;
  /** ピースが手元を離れている。 */
  shown: boolean;
  /** 置けない所で離した直後。ピースは、離した所に留まってから手元へ戻る。 */
  rejected: boolean;
};

/** ピースを取った所に残る、ピースの形のへこみ。 */
function TangramTraceArt({
  layout,
  pieceIndex,
  shape,
  shown,
  rejected,
}: TangramTraceProps) {
  const filterId = `tangram-trace-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const center = getHandCenter(layout, shape, pieceIndex);
  return (
    center !== null && (
      <svg
        aria-hidden="true"
        data-trace={shown ? "" : undefined}
        className={cn(
          "pointer-events-none absolute size-px overflow-visible transition-opacity duration-0",
          !shown && "opacity-0",
        )}
        style={{
          left: center.x,
          top: center.y,
          // 戻るピースが着いて覆うまで残す。
          transitionDelay: shown
            ? undefined
            : `${(rejected ? REJECTION_HOLD_MS : 0) + RETURN_MS}ms`,
        }}
      >
        <PlayRecessFilter id={filterId} depth="shallow" unitsPerPixel={1} />
        <path
          d={createPieceFacePath(layout, shape)}
          filter={`url(#${filterId})`}
          className="fill-play-recess"
        />
      </svg>
    )
  );
}

export const TangramTrace = memo(TangramTraceArt);
