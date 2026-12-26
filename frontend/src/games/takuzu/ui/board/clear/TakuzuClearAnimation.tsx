import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TakuzuClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const waveCellSelector = "[data-clear-wave-step]";

export const CLEAR_WAVE_STAGGER_MS = 70;
const CLEAR_WAVE_DURATION_MS = 380;
const CLEAR_WAVE_PEAK_OFFSET = 0.4;
export const CLEAR_WAVE_PEAK_MS =
  CLEAR_WAVE_DURATION_MS * CLEAR_WAVE_PEAK_OFFSET;
const CLEAR_HOLD_MS = 240;

const litCell = {
  color: "var(--play-touch)",
  backgroundColor: "var(--play-own-color)",
  // マスの継ぎ目に、画面の地の細い線が見えないようにする。
  boxShadow: "0 0 0 0.5px var(--play-own-color)",
} as const satisfies Keyframe;

/** 明るい画面では数字を明るくしても光って見えないので、行の面を緑に、最初からある数字も含めて数字を白く光らせる。 */
const clearWaveKeyframes: Keyframe[] = [
  {},
  { ...litCell, offset: CLEAR_WAVE_PEAK_OFFSET - 0.15 },
  { ...litCell, offset: CLEAR_WAVE_PEAK_OFFSET + 0.15 },
  {},
];

function getWaveStep(element: HTMLElement): number {
  return Number(element.dataset.clearWaveStep ?? 0);
}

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
