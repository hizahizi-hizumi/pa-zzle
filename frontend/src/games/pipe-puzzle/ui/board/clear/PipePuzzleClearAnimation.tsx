import { type ReactNode, useLayoutEffect, useRef } from "react";

import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import { listPipePuzzleWaterSteps } from "@/games/pipe-puzzle/puzzle/rules";
import { playAnimations } from "@/lib/motion";

type PipePuzzleClearAnimationProps = {
  active: boolean;
  board: PipePuzzleBoard;
  turns: readonly number[];
  onComplete: () => void;
  children: ReactNode;
};

/** 水が、出る所からいちばん遠いパイプへ届くまで。 */
const FLOW_MS = 1200;
const PIPE_FILL_MS = 120;
const CLEAR_HOLD_MS = 400;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const waterSelector = "[data-water]";

const pipeFillKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/** 水の出る所から、つながったパイプをたどって、盤面全体へ水を流し直す。 */
export function PipePuzzleClearAnimation({
  active,
  board,
  turns,
  onComplete,
  children,
}: PipePuzzleClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const steps = listPipePuzzleWaterSteps(board, turns).map(
          (step) => step ?? 0,
        );
        const farthestStep = Math.max(1, ...steps);
        const waters =
          containerRef.current?.querySelectorAll(waterSelector) ?? [];
        return Array.from(waters).flatMap(
          (water, cellIndex) =>
            water.animate?.(pipeFillKeyframes, {
              duration: PIPE_FILL_MS,
              delay: ((steps[cellIndex] ?? 0) / farthestStep) * FLOW_MS,
              fill: "backwards",
            }) ?? [],
        );
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, board, turns, onComplete]);

  return (
    <div ref={containerRef} className="relative size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };
