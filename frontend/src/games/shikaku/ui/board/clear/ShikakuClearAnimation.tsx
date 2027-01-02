import { type ReactNode, useEffect, useRef } from "react";

import {
  CLEAR_HOLD_MS,
  CLEAR_PART_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations } from "@/lib/motion";

type ShikakuClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 数字を四角の色に染めて、切り分けた形だけを残す。 */
function animateClues(container: HTMLElement): Animation[] {
  return Array.from(container.querySelectorAll("[data-clear-delay]")).flatMap(
    (clues) =>
      clues.animate?.([{ opacity: 1 }, { opacity: 0 }], {
        delay: Number(clues.getAttribute("data-clear-delay")),
        duration: CLEAR_PART_MS,
        easing: "ease-in-out",
        fill: "both",
      }) ?? [],
  );
}

/** 最後に引いた四角から順に数字を消し、切り分けた形だけを残して結果へ進める。 */
export function ShikakuClearAnimation({
  active,
  onComplete,
  children,
}: ShikakuClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate() {
        return container ? animateClues(container) : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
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
