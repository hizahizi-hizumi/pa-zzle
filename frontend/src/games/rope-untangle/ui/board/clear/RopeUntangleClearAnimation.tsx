import { type ReactNode, useLayoutEffect, useRef } from "react";

import { playAnimations } from "@/lib/motion";

type RopeUntangleClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const ROPE_GLOW_MS = 360;
const ROPE_GLOW_INTERVAL_MS = 90;
const CLEAR_HOLD_MS = 250;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const ropeGlowKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.3 },
  { opacity: 0 },
];

/** ほどけたロープを、1本ずつ順に光らせる。 */
export function RopeUntangleClearAnimation({
  active,
  onComplete,
  children,
}: RopeUntangleClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const lights = Array.from(
          containerRef.current?.querySelectorAll("[data-rope-light]") ?? [],
        );
        return lights.flatMap(
          (light, index) =>
            light.animate?.(ropeGlowKeyframes, {
              duration: ROPE_GLOW_MS,
              delay: index * ROPE_GLOW_INTERVAL_MS,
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
