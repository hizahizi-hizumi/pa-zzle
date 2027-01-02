import { type RefObject, useLayoutEffect } from "react";
import {
  animateClearChange,
  animateClearVanish,
  CLEAR_HOLD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations } from "@/lib/motion";

function animateScene(scene: HTMLElement): Animation[] {
  return [
    ...[...scene.querySelectorAll('[data-clear="vanish"]')].flatMap((element) =>
      animateClearVanish(element),
    ),
    ...animateClearChange(
      scene.querySelector('[data-clear="appear"]'),
      { opacity: 0 },
      { opacity: 1 },
    ),
    ...animateClearChange(
      scene.querySelector("[data-clear-wall]"),
      { borderColor: "var(--play-line-color)" },
      { borderColor: "transparent" },
    ),
  ];
}

/** 完成した姿で描いた盤面を、解き終える前の姿から同時に変える。 */
export function useShuttleParkingClearAnimation(
  sceneRef: RefObject<HTMLElement | null>,
  active: boolean,
  onComplete: () => void,
): void {
  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) return;
    return playAnimations({
      animate: () => (sceneRef.current ? animateScene(sceneRef.current) : []),
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [sceneRef, active, onComplete]);
}
