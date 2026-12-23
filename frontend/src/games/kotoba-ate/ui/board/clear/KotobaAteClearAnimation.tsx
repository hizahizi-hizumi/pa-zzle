import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type KotobaAteClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const answerFlapSelector = "[data-kotoba-ate-answer] > *";

const FLAP_STAGGER_MS = 90;
const FLAP_TURN_DURATION_MS = 320;
const SPELLING_READ_MS = 1_100;

const flapTurnKeyframes: Keyframe[] = [
  { transform: "scaleY(1)" },
  { transform: "scaleY(0)", offset: 0.45 },
  { transform: "scaleY(1)" },
];

export function KotobaAteClearAnimation({
  active,
  onComplete,
  children,
}: KotobaAteClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const flaps =
          containerRef.current?.querySelectorAll<HTMLElement>(
            answerFlapSelector,
          ) ?? [];
        return Array.from(flaps).flatMap(
          (flap, index) =>
            flap.animate?.(flapTurnKeyframes, {
              duration: FLAP_TURN_DURATION_MS,
              delay: index * FLAP_STAGGER_MS,
              easing: MOTION_EASING.celebrate,
            }) ?? [],
        );
      },
      completion: { type: "after-animations", holdMs: SPELLING_READ_MS },
      reducedMotionHoldMs: SPELLING_READ_MS,
      unanimatedHoldMs: SPELLING_READ_MS,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return <div ref={containerRef}>{children}</div>;
}
