import { type ReactNode, useLayoutEffect, useRef } from "react";

import { playAnimations } from "@/lib/motion";

type MatchstickClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CELL_INTERVAL_MS = 90;
const GLOW_MS = 360;
const CLEAR_HOLD_MS = 400;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const glowKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.35 },
  { opacity: 0 },
];

/** 式の左の字から順に、棒の頭を光らせる。 */
export function MatchstickClearAnimation({
  active,
  onComplete,
  children,
}: MatchstickClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const glows = Array.from(
          containerRef.current?.querySelectorAll<SVGElement>(
            "[data-stick-glow]",
          ) ?? [],
        );
        return glows.flatMap(
          (glow) =>
            glow.animate?.(glowKeyframes, {
              duration: GLOW_MS,
              delay: Number(glow.dataset.stickGlow) * CELL_INTERVAL_MS,
            }) ?? [],
        );
      },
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
