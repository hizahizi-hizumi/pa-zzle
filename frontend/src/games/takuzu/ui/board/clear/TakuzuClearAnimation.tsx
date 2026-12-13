import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TakuzuClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 波の中の順番を持つ数字。盤面のマスの数字が `data-clear-wave-step` に行の番号を置く。 */
const waveCellSelector = "[data-clear-wave-step]";

export const CLEAR_WAVE_STAGGER_MS = 70;
const CLEAR_WAVE_DURATION_MS = 380;
const CLEAR_WAVE_PEAK_OFFSET = 0.4;
export const CLEAR_WAVE_PEAK_MS =
  CLEAR_WAVE_DURATION_MS * CLEAR_WAVE_PEAK_OFFSET;
const CLEAR_HOLD_MS = 240;

const clearWaveKeyframes: Keyframe[] = [
  { filter: "brightness(1) drop-shadow(0 0 0 rgb(124 242 160 / 0))" },
  {
    filter: "brightness(2.4) drop-shadow(0 0 6px rgb(124 242 160 / 0.9))",
    offset: CLEAR_WAVE_PEAK_OFFSET,
  },
  { filter: "brightness(1) drop-shadow(0 0 0 rgb(124 242 160 / 0))" },
];

function getWaveStep(element: HTMLElement): number {
  return Number(element.dataset.clearWaveStep ?? 0);
}

/** 数字を上の行から1行ずつ明るく光らせてから結果へ進める。 */
export function TakuzuClearAnimation({
  active,
  onComplete,
  children,
}: TakuzuClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const cellElements =
          containerRef.current?.querySelectorAll<HTMLElement>(
            waveCellSelector,
          ) ?? [];
        return Array.from(cellElements).flatMap(function animateCell(element) {
          return (
            element.animate?.(clearWaveKeyframes, {
              duration: CLEAR_WAVE_DURATION_MS,
              delay: getWaveStep(element) * CLEAR_WAVE_STAGGER_MS,
              easing: MOTION_EASING.celebrate,
            }) ?? []
          );
        });
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}
