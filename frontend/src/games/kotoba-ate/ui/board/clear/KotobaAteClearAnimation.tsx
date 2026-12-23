import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
  CLEAR_PART_ATTRIBUTE,
  type KotobaAteClearPart,
} from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import {
  CLEAR_READ_MS,
  CLEAR_STILL_READ_MS,
  clearPartMotions,
} from "@/games/kotoba-ate/ui/board/clear/clear-timing";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type KotobaAteClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const clearParts = Object.keys(clearPartMotions) as KotobaAteClearPart[];

export function KotobaAteClearAnimation({
  active,
  onComplete,
  children,
}: KotobaAteClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 描く前に始めて、動き出すまでの間に、引かせた後の姿を一瞬見せない。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    return playAnimations({
      animate: () =>
        clearParts.flatMap((part) => {
          const { keyframes, delayMs, durationMs } = clearPartMotions[part];
          const elements =
            containerRef.current?.querySelectorAll<HTMLElement>(
              `[${CLEAR_PART_ATTRIBUTE}="${part}"]`,
            ) ?? [];
          return Array.from(elements, (element) =>
            element.animate?.(keyframes, {
              duration: durationMs,
              delay: delayMs,
              easing: MOTION_EASING.standard,
              fill: "backwards",
            }),
          ).filter((animation) => animation !== undefined);
        }),
      completion: { type: "after-animations", holdMs: CLEAR_READ_MS },
      reducedMotionHoldMs: CLEAR_STILL_READ_MS,
      unanimatedHoldMs: CLEAR_STILL_READ_MS,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  // 盤面とキーの並べ方を、中に置く画面に任せる。
  return (
    <div ref={containerRef} className="contents">
      {children}
    </div>
  );
}
