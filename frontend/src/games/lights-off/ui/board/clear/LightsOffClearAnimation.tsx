import { type ReactNode, useLayoutEffect, useRef } from "react";

import { getLightsOffCellPosition } from "@/games/lights-off/puzzle/board";
import { LIGHT_SPREAD_MS } from "@/games/lights-off/ui/board/light-spread";
import { playAnimations } from "@/lib/motion";

type LightsOffClearAnimationProps = {
  active: boolean;
  size: number;
  /** 最後に押したマス。読み込み直した直後は無い。 */
  lastPressedCellIndex: number | null;
  onComplete: () => void;
  children: ReactNode;
};

/** 光が、最後に押したマスからいちばん遠いマスへ届くまで。 */
const WAVE_MS = 480;
const CELL_GLOW_MS = 240;
const CLEAR_HOLD_MS = 250;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const lightSelector = "[data-light]";

const cellGlowKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.25 },
  { opacity: 0 },
];

function listStepsFromCell(size: number, originCellIndex: number): number[] {
  const origin = getLightsOffCellPosition(size, originCellIndex);
  return Array.from({ length: size * size }, (_, cellIndex) => {
    const { row, column } = getLightsOffCellPosition(size, cellIndex);
    return Math.abs(row - origin.row) + Math.abs(column - origin.column);
  });
}

/** 最後に押したマスから、押したときと同じ上下左右へ、マスが順に光っては消えて盤の端まで抜ける。 */
export function LightsOffClearAnimation({
  active,
  size,
  lastPressedCellIndex,
  onComplete,
  children,
}: LightsOffClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        if (lastPressedCellIndex === null) {
          return [];
        }
        const steps = listStepsFromCell(size, lastPressedCellIndex);
        const lights = Array.from(
          containerRef.current?.querySelectorAll<HTMLElement>(lightSelector) ??
            [],
          (element) => ({
            element,
            step: steps[Number(element.dataset.light)] ?? 0,
          }),
        );
        const farthestStep = Math.max(...lights.map(({ step }) => step));
        return lights.flatMap(({ element, step }) => {
          // 押したマスまで光ると、消したばかりの明かりが点き直して見える。
          return step === 0
            ? []
            : (element.animate?.(cellGlowKeyframes, {
                duration: CELL_GLOW_MS,
                delay: LIGHT_SPREAD_MS + ((step - 1) / farthestStep) * WAVE_MS,
              }) ?? []);
        });
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, size, lastPressedCellIndex, onComplete]);

  return (
    <div ref={containerRef} className="relative size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };
