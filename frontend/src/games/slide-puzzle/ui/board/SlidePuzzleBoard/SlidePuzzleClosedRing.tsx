import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";
import {
  RING_CANVAS_SIZE,
  RING_CENTER,
  ringRadiusByBoardSize,
  ringStrokeWidthClassNames,
} from "@/games/slide-puzzle/ui/board/ring";
import { slidePuzzleToneClassNames } from "@/games/slide-puzzle/ui/slide-puzzle-tone";
import { cn } from "@/lib/utils";

type SlidePuzzleClosedRingProps = {
  boardSize: SlidePuzzleBoardSize;
};

/** タイルより先に並べ、つなげる面をタイルの下に敷く。 */
export function SlidePuzzleClosedRing({
  boardSize,
}: SlidePuzzleClosedRingProps) {
  const tilesSide = `${((boardSize - 1) / boardSize) * 100}%`;

  return (
    <>
      {/* 盤面の全体がそろったことが見えるよう、タイルの隙間を埋めて、空白のほかを1枚につなげる。 */}
      <span
        data-clear="appear"
        aria-hidden="true"
        data-joined-sheet=""
        className="pointer-events-none absolute inset-0"
      >
        {[
          { width: "100%", height: tilesSide },
          { width: tilesSide, height: "100%" },
        ].map((size) => (
          <span
            key={size.width}
            className="absolute top-0 left-0 p-(--tile-gap)"
            style={size}
          >
            <span className="block size-full rounded-md bg-play-touch" />
          </span>
        ))}
      </span>
      <svg
        data-clear="appear"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-1 size-full"
        viewBox={`0 0 ${RING_CANVAS_SIZE} ${RING_CANVAS_SIZE}`}
      >
        <circle
          className={cn(
            "fill-none",
            slidePuzzleToneClassNames.closedRing,
            ringStrokeWidthClassNames.closed,
          )}
          cx={RING_CENTER}
          cy={RING_CENTER}
          r={ringRadiusByBoardSize[boardSize]}
        />
      </svg>
    </>
  );
}
