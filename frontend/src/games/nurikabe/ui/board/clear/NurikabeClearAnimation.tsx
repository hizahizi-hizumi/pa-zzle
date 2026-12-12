import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NurikabeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 波の中の順番を持つ海のマス。盤面の海のマスが `data-clear-wave-step` に順番を置く。 */
const waveCellSelector = "[data-clear-wave-step]";

const CLEAR_WAVE_STAGGER_MS = 45;
const CLEAR_WAVE_DURATION_MS = 420;
const CLEAR_HOLD_MS = 320;

const clearWaveKeyframes: Keyframe[] = [
  { opacity: 1 },
  { opacity: 0.45, offset: 0.4 },
  { opacity: 1 },
];

function getWaveStep(element: HTMLElement): number {
  return Number(element.dataset.clearWaveStep ?? 0);
}

/** つながった海を、最初の海のマスから広がる順に明るませてから結果へ進める。 */
export function NurikabeClearAnimation({
  active,
  onComplete,
  children,
}: NurikabeClearAnimationProps) {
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
