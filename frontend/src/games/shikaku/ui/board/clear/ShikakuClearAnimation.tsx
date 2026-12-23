import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type ShikakuClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_DURATION_MS = 700;
const CLEAR_HOLD_MS = 400;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

const clearKeyframes: Keyframe[] = [
  { filter: "brightness(1)" },
  { filter: "brightness(1.2)", offset: 0.4 },
  { filter: "brightness(1)" },
];

export function ShikakuClearAnimation({
  active,
  onComplete,
  children,
}: ShikakuClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const animation = containerRef.current?.animate?.(clearKeyframes, {
          duration: CLEAR_DURATION_MS,
          easing: MOTION_EASING.celebrate,
        });
        return animation ? [animation] : [];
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
