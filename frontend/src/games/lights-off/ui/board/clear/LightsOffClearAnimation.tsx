import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type LightsOffClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_DISTANCE_INTERVAL_MS = 70;
const CLEAR_GLOW_DURATION_MS = 480;
const CLEAR_HOLD_MS = 700;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

const glowKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 0.85, offset: 0.3 },
  { opacity: 0 },
];

function animateGlow(container: HTMLElement): Animation[] {
  return Array.from(container.querySelectorAll("[data-clear-glow]")).flatMap(
    (element) =>
      element.animate?.(glowKeyframes, {
        duration: CLEAR_GLOW_DURATION_MS,
        delay:
          Number(element.getAttribute("data-clear-distance")) *
          CLEAR_DISTANCE_INTERVAL_MS,
        easing: MOTION_EASING.celebrate,
      }) ?? [],
  );
}

/** 最後に押したマスから、光の輪を盤の端まで1回だけ広げ、全部消えた盤を見せてから結果へ進める。 */
export function LightsOffClearAnimation({
  active,
  onComplete,
  children,
}: LightsOffClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate: () => (container ? animateGlow(container) : []),
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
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

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };
