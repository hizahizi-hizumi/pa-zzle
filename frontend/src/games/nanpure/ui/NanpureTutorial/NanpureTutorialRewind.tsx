import { type ReactNode, useEffect, useRef } from "react";

import { CLEAR_CHANGE_MS } from "@/games/play-motion";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NanpureTutorialRewindProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 最初からある数字は始めの盤面に残るので消さない。 */
const enteredDigitSelector = '[data-nanpure-digit="entered"]';
const REWIND_SETTLE_MS = 120;

const rewindKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

export function NanpureTutorialRewind({
  active,
  onComplete,
  children,
}: NanpureTutorialRewindProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const digitElements =
          containerRef.current?.querySelectorAll<HTMLElement>(
            enteredDigitSelector,
          ) ?? [];
        return Array.from(digitElements).flatMap(
          function animateDigit(element) {
            return (
              element.animate?.(rewindKeyframes, {
                duration: CLEAR_CHANGE_MS,
                easing: MOTION_EASING.settle,
                // 始まりの盤面へ替わるまで、消した数字を出し直さない。
                fill: "both",
              }) ?? []
            );
          },
        );
      },
      completion: { type: "after-animations", holdMs: REWIND_SETTLE_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return <div ref={containerRef}>{children}</div>;
}
