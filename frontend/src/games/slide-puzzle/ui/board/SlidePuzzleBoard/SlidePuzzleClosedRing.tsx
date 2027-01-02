import { useLayoutEffect, useRef } from "react";
import {
  drawClosingLine,
  getMotionOption,
  STILL_HOLD_MS,
} from "@/games/motion-option";
import {
  CLEAR_HOLD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";
import {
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

const slantKeyframes: Keyframe[] = [-100, 300].map((p) => ({
  clipPath: `polygon(-40% 0%, ${p / 3}% 0%, ${(p + 100) / 3}% 100%, -40% 100%)`,
}));

function animateOption(
  trace: SVGSVGElement | null,
  sheet: HTMLElement | null,
): Animation[] {
  const option = getMotionOption();
  const board = sheet?.closest<HTMLElement>("[role=group]");
  if (option === 3 && board) {
    board.style.position = "relative";
    return drawClosingLine(board, { x: 5 / 6, y: 5 / 6 });
  }
  if (!trace || !sheet || option === 4) {
    return [];
  }
  if (option === 5) {
    const circle = trace.querySelector("circle");
    return [
      ...(circle
        ? [
            circle.animate(
              [{ strokeDashoffset: 1.01 }, { strokeDashoffset: 0 }],
              {
                duration: 760,
                delay: 260,
                easing: "cubic-bezier(0.45, 0.05, 0.4, 1)",
                fill: "backwards",
              },
            ),
          ]
        : []),
      sheet.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        delay: 1020,
        easing: "ease-out",
        fill: "backwards",
      }),
    ];
  }
  const keyframes = option === 2 ? slantKeyframes : sheetJoinKeyframes;
  return [trace, sheet].map((element) =>
    element.animate(keyframes, sheetJoinTiming),
  );
}

/** タイルより先に並べ、つなげる面をタイルの下に敷く。 */
export function SlidePuzzleClosedRing({
  boardSize,
  clearing,
  onClearAnimationComplete,
}: SlidePuzzleClosedRingProps) {
  const traceRef = useRef<SVGSVGElement>(null);
  const sheetRef = useRef<HTMLSpanElement>(null);
  const tilesSide = `${((boardSize - 1) / boardSize) * 100}%`;

  // そろった姿が一瞬見えてから広がり始めないよう、描く前に動きを始める。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }

    return playAnimations({
      animate: () => animateOption(traceRef.current, sheetRef.current),
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: STILL_HOLD_MS,
      onFinished: onClearAnimationComplete,
    });
  }, [clearing, onClearAnimationComplete]);

  if (getMotionOption() === 3 || getMotionOption() === 4) {
    return <span ref={sheetRef} />;
  }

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
        ref={traceRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-1 size-full"
        viewBox={`0 0 ${RING_CANVAS_SIZE} ${RING_CANVAS_SIZE}`}
      >
        <circle
          pathLength={1}
          strokeDasharray={1.01}
          transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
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
