import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type FleetPuzzleClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const SWELL_DURATION_MS = 900;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

const swellKeyframes: Keyframe[] = [
  { transform: "translateY(0)" },
  { transform: "translateY(-9px)", offset: 0.35 },
  { transform: "translateY(4px)", offset: 0.7 },
  { transform: "translateY(0)" },
];

/** 見つけた船を波で揺らして結果へ進める。 */
export function FleetPuzzleClearAnimation({
  active,
  onComplete,
  children,
}: FleetPuzzleClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    return playAnimations({
      animate() {
        const ships =
          containerRef.current?.querySelectorAll("[data-ship]") ?? [];
        return Array.from(ships).flatMap(
          (ship) =>
            ship.animate?.(swellKeyframes, {
              duration: SWELL_DURATION_MS,
              easing: MOTION_EASING.celebrate,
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
