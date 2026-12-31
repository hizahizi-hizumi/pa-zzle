import { type ReactNode, useEffect, useRef } from "react";

import { CLEAR_CHANGE_MS } from "@/games/play-motion";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TakuzuTutorialRewindProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const placedDigitSelector = '[data-takuzu-tile="placed"] [data-takuzu-digit]';
const REWIND_SETTLE_MS = 80;

const rewindKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];

export function TakuzuTutorialRewind({
  active,
  onComplete,
  children,
}: TakuzuTutorialRewindProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const digitElements =
          containerRef.current?.querySelectorAll<SVGElement>(
            placedDigitSelector,
          ) ?? [];
        return Array.from(digitElements).flatMap(
          function animateDigit(element) {
            return (
              element.animate?.(rewindKeyframes, {
                duration: CLEAR_CHANGE_MS,
                easing: MOTION_EASING.settle,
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

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}
