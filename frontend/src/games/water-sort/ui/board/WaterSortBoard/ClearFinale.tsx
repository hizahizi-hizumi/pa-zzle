import { type RefObject, useEffect, useEffectEvent } from "react";
import {
  animateClearChange,
  CLEAR_HOLD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import type { WaterSortState } from "@/games/water-sort/puzzle/state";
import { playAnimations, prefersReducedMotion } from "@/lib/motion";

type ClearFinaleProps = {
  state: WaterSortState;
  /** state の試験管の添字と同じ順。 */
  bottleRefs: RefObject<Array<HTMLElement | null>>;
  /** 盤の外の、使い終えた操作。 */
  controlsRef?: RefObject<HTMLElement | null>;
  onDone: () => void;
};

/** 空の試験管と使い終えた操作を消し、そろった試験管だけを残す。 */
export function ClearFinale({
  state,
  bottleRefs,
  controlsRef,
  onDone,
}: ClearFinaleProps) {
  function listVanishingElements(): HTMLElement[] {
    const emptyBottles = state.flatMap((contents, bottleIndex) =>
      contents.length === 0 ? [bottleRefs.current[bottleIndex]] : [],
    );
    return [...emptyBottles, controlsRef?.current].filter(
      (element) => element != null,
    );
  }

  const animateFinale = useEffectEvent(function animateFinale() {
    return listVanishingElements().flatMap((element) =>
      animateClearChange(element, { opacity: 1 }, { opacity: 0 }),
    );
  });

  const hideVanishing = useEffectEvent(function hideVanishing() {
    return listVanishingElements().flatMap(
      (element) =>
        element.animate?.([{ opacity: 0 }], {
          duration: 0,
          fill: "forwards",
        }) ?? [],
    );
  });

  const finish = useEffectEvent(onDone);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 片付ける盤面が替わったときだけ始め直す
  useEffect(() => {
    const hidden = prefersReducedMotion() ? hideVanishing() : [];
    const cancel = playAnimations({
      animate: animateFinale,
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      onFinished: finish,
    });
    return () => {
      cancel();
      for (const animation of hidden) {
        animation.cancel();
      }
    };
  }, [state]);

  return null;
}
