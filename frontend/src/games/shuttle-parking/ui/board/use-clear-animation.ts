import { type RefObject, useEffect } from "react";
import {
  MOTION_EASING,
  playAnimations,
  prefersReducedMotion,
} from "@/lib/motion";

/** 盤面が広くても、全員が現れるまでの長さを変えない。 */
const clearSweepMs = 420;
const clearHopMs = 420;
/** 全員が並んだ姿を見せておく長さ。 */
const clearHoldMs = 420;
const reducedMotionClearMs = 900;

export function useShuttleParkingClearAnimation(
  targetRef: RefObject<HTMLElement | null>,
  clearing: boolean,
  departureShown: boolean,
  onComplete: () => void,
): void {
  useEffect(() => {
    if (!clearing || !departureShown) return;
    const groups = [
      ...(targetRef.current?.querySelectorAll("[data-clear-group]") ?? []),
    ].filter((group) => typeof group.animate === "function");
    if (prefersReducedMotion()) {
      for (const group of groups) {
        group.animate([{ opacity: 1 }, { opacity: 1 }], reducedMotionClearMs);
      }
    }
    return playAnimations({
      animate: () =>
        groups.map((group, step) =>
          group.animate(
            // 長さの単位は、盤面の1マス。
            [
              { opacity: 0, transform: "translateY(0.3px)" },
              { opacity: 1, transform: "translateY(-0.2px)", offset: 0.5 },
              { opacity: 1, transform: "translateY(0)" },
            ],
            {
              duration: clearHopMs,
              delay: (step / groups.length) * clearSweepMs,
              easing: MOTION_EASING.standard,
              fill: "forwards",
            },
          ),
        ),
      completion: { type: "after-animations", holdMs: clearHoldMs },
      reducedMotionHoldMs: reducedMotionClearMs,
      unanimatedHoldMs: clearHoldMs,
      onFinished: onComplete,
    });
  }, [targetRef, clearing, departureShown, onComplete]);
}
