import { useLayoutEffect, useRef } from "react";

import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";
import {
  REDUCED_MOTION_RING_CLOSED_HOLD_MS,
  RING_CLOSED_HOLD_MS,
  RING_TRACE_DASH_LENGTH,
  ringFillKeyframes,
  ringFillTiming,
  ringTraceKeyframes,
  ringTraceTiming,
} from "@/games/slide-puzzle/ui/board/clear-ring";
import {
  CLOSED_RING_STROKE_WIDTH,
  RING_CANVAS_SIZE,
  RING_CENTER,
  ringRadiusByBoardSize,
} from "@/games/slide-puzzle/ui/board/ring";
import { slidePuzzleToneClassNames } from "@/games/slide-puzzle/ui/slide-puzzle-tone";
import { playAnimations } from "@/lib/motion";
import { cn } from "@/lib/utils";

const viewBox = `0 0 ${RING_CANVAS_SIZE} ${RING_CANVAS_SIZE}`;

type SlidePuzzleClosedRingProps = {
  boardSize: SlidePuzzleBoardSize;
  clearing: boolean;
  onClearAnimationComplete: () => void;
};

export function SlidePuzzleClosedRing({
  boardSize,
  clearing,
  onClearAnimationComplete,
}: SlidePuzzleClosedRingProps) {
  const traceRef = useRef<SVGCircleElement>(null);
  const fillRef = useRef<SVGCircleElement>(null);
  const underlayRef = useRef<SVGCircleElement>(null);
  const circle = {
    cx: RING_CENTER,
    cy: RING_CENTER,
    r: ringRadiusByBoardSize[boardSize],
  };

  // 閉じた円が一瞬見えてからなぞり始めないよう、描く前に動きを始める。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }

    return playAnimations({
      animate: () =>
        [
          traceRef.current?.animate?.(ringTraceKeyframes, ringTraceTiming),
          fillRef.current?.animate?.(ringFillKeyframes, ringFillTiming),
          underlayRef.current?.animate?.(ringFillKeyframes, ringFillTiming),
        ].filter((animation) => animation !== undefined),
      completion: { type: "after-animations", holdMs: RING_CLOSED_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_RING_CLOSED_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onClearAnimationComplete,
    });
  }, [clearing, onClearAnimationComplete]);

  return (
    <>
      {/* 背景は盤面の外にあって乗算の相手にならないので、円の中でもタイルの境目が残るよう、隙間の下に色を敷く。 */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-1 size-full"
        viewBox={viewBox}
      >
        <circle ref={underlayRef} className="fill-play-recess" {...circle} />
      </svg>
      {/* 数字の上から染めても数字が沈まないよう、塗りだけを乗算で重ねる。 */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full mix-blend-multiply"
        viewBox={viewBox}
      >
        <circle
          ref={fillRef}
          className={slidePuzzleToneClassNames.closedRingFill}
          {...circle}
        />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full"
        viewBox={viewBox}
      >
        <circle
          ref={traceRef}
          className={cn("fill-none", slidePuzzleToneClassNames.ringStroke)}
          {...circle}
          strokeWidth={CLOSED_RING_STROKE_WIDTH}
          pathLength={1}
          strokeDasharray={RING_TRACE_DASH_LENGTH}
          transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
        />
      </svg>
    </>
  );
}
