import { type RefObject, useEffect } from "react";
import {
  MOTION_EASING,
  playAnimations,
  prefersReducedMotion,
} from "@/lib/motion";

/** 盤面が広くても、照らし終えるまでの長さを変えない。 */
const clearSweepMs = 420;
const clearLightMs = 460;
const clearHoldMs = 160;
/** 動きを減らす設定で、照らし終えた姿を見せておく長さ。 */
const reducedMotionClearMs = 700;

export function useShuttleParkingClearAnimation(
  targetRef: RefObject<HTMLElement | null>,
  clearing: boolean,
  departureShown: boolean,
  onComplete: () => void,
): void {
  useEffect(() => {
    if (!clearing || !departureShown) return;
    const lights = [
      ...(targetRef.current?.querySelectorAll("[data-clear-light]") ?? []),
    ].filter((light) => typeof light.animate === "function");
    if (prefersReducedMotion()) {
      for (const light of lights) {
        light.animate(
          [{ opacity: 0.95 }, { opacity: 0.95 }],
          reducedMotionClearMs,
        );
      }
    }
    return playAnimations({
      animate: () =>
        lights.map((light, step) =>
          light.animate(
            [{ opacity: 0 }, { opacity: 0.95, offset: 0.4 }, { opacity: 0 }],
            {
              duration: clearLightMs,
              delay: (step / lights.length) * clearSweepMs,
              easing: MOTION_EASING.standard,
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
