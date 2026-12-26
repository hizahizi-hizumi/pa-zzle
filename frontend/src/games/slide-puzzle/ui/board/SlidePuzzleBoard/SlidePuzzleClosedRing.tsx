import { useLayoutEffect, useRef } from "react";

import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";
import {
  REDUCED_MOTION_RING_CLOSED_HOLD_MS,
  RING_CLOSED_HOLD_MS,
  RING_TRACE_DASH_LENGTH,
  ringTraceKeyframes,
  ringTraceTiming,
  sheetJoinKeyframes,
  sheetJoinTiming,
} from "@/games/slide-puzzle/ui/board/clear-ring";
import {
  RING_CANVAS_SIZE,
  RING_CENTER,
  ringRadiusByBoardSize,
  ringStrokeWidthClassNames,
} from "@/games/slide-puzzle/ui/board/ring";
import { slidePuzzleToneClassNames } from "@/games/slide-puzzle/ui/slide-puzzle-tone";
import { playAnimations } from "@/lib/motion";
import { cn } from "@/lib/utils";

type SlidePuzzleClosedRingProps = {
  boardSize: SlidePuzzleBoardSize;
  clearing: boolean;
  onClearAnimationComplete: () => void;
};

/** タイルより先に並べ、つなげる面をタイルの下に敷く。 */
export function SlidePuzzleClosedRing({
  boardSize,
  clearing,
  onClearAnimationComplete,
}: SlidePuzzleClosedRingProps) {
  const traceRef = useRef<SVGCircleElement>(null);
  const sheetRef = useRef<HTMLSpanElement>(null);
  const tilesSide = `${((boardSize - 1) / boardSize) * 100}%`;

  // 閉じた円が一瞬見えてからなぞり始めないよう、描く前に動きを始める。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }

    return playAnimations({
      animate: () =>
        [
          traceRef.current?.animate?.(ringTraceKeyframes, ringTraceTiming),
          sheetRef.current?.animate?.(sheetJoinKeyframes, sheetJoinTiming),
        ].filter((animation) => animation !== undefined),
      completion: { type: "after-animations", holdMs: RING_CLOSED_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_RING_CLOSED_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onClearAnimationComplete,
    });
  }, [clearing, onClearAnimationComplete]);

  return (
    <>
      {/* 盤面の全体がそろったことが見えるよう、タイルの隙間を埋めて、空白のほかを1枚につなげる。 */}
      <span
        ref={sheetRef}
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
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-1 size-full"
        viewBox={`0 0 ${RING_CANVAS_SIZE} ${RING_CANVAS_SIZE}`}
      >
        <circle
          ref={traceRef}
          className={cn(
            "fill-none",
            slidePuzzleToneClassNames.closedRing,
            ringStrokeWidthClassNames.closed,
          )}
          cx={RING_CENTER}
          cy={RING_CENTER}
          r={ringRadiusByBoardSize[boardSize]}
          pathLength={1}
          strokeDasharray={RING_TRACE_DASH_LENGTH}
          transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
        />
      </svg>
    </>
  );
}
