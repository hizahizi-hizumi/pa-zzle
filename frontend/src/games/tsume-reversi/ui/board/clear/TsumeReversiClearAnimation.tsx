import { type ReactNode, useLayoutEffect, useRef } from "react";

import { getTsumeReversiCellPosition } from "@/games/tsume-reversi/puzzle/board";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TsumeReversiClearAnimationProps = {
  active: boolean;
  /** 最後に置いたマス。 */
  lastPlacedCellIndex: number | null;
  onComplete: () => void;
  children: ReactNode;
};

/** 動きが隣のマスへ移るまで。 */
const STEP_MS = 60;
const STONE_BEAT_MS = 320;
const CLEAR_HOLD_MS = 300;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const stoneBeatKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.12)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** 縦・横・斜めに隣り合うマスを1歩と数える。 */
function countSteps(fromCellIndex: number, toCellIndex: number): number {
  const from = getTsumeReversiCellPosition(fromCellIndex);
  const to = getTsumeReversiCellPosition(toCellIndex);
  return Math.max(
    Math.abs(from.row - to.row),
    Math.abs(from.column - to.column),
  );
}

/** 最後に置いた石から、石が順にふくらんで盤の端まで伝わる。 */
export function TsumeReversiClearAnimation({
  active,
  lastPlacedCellIndex,
  onComplete,
  children,
}: TsumeReversiClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const cells = containerRef.current?.querySelectorAll("button") ?? [];
        return Array.from(cells).flatMap(
          (cell, cellIndex) =>
            cell.querySelector("[data-stone]")?.animate?.(stoneBeatKeyframes, {
              duration: STONE_BEAT_MS,
              delay:
                countSteps(lastPlacedCellIndex ?? cellIndex, cellIndex) *
                STEP_MS,
              easing: MOTION_EASING.standard,
            }) ?? [],
        );
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, lastPlacedCellIndex, onComplete]);

  return (
    <div ref={containerRef} className="relative size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };
