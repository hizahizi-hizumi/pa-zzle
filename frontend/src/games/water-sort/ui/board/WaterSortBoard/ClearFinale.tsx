import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  animateClearVanish,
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
  boardAreaRef: RefObject<HTMLElement | null>;
  skippableByTouch: boolean;
  onDone: () => void;
};

/** 空の試験管と使い終えた操作を消し、そろった試験管だけを残す。 */
export function ClearFinale({
  state,
  bottleRefs,
  controlsRef,
  boardAreaRef,
  skippableByTouch,
  onDone,
}: ClearFinaleProps) {
  const [skipAreaTop, setSkipAreaTop] = useState(0);
  const [done, setDone] = useState(false);
  const doneRef = useRef(false);

  useLayoutEffect(() => {
    setSkipAreaTop(
      Math.max(0, boardAreaRef.current?.getBoundingClientRect().top ?? 0),
    );
  }, [boardAreaRef]);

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
      animateClearVanish(element),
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

  // 演出が終わるのと触れて飛ばすのが重なっても、一度だけ終える。
  function finish(): void {
    if (doneRef.current) {
      return;
    }
    doneRef.current = true;
    setDone(true);
    onDone();
  }
  const handleFinished = useEffectEvent(finish);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 片付ける盤面が替わったときだけ始め直す
  useEffect(() => {
    const hidden = prefersReducedMotion() ? hideVanishing() : [];
    const cancel = playAnimations({
      animate: animateFinale,
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      onFinished: handleFinished,
    });
    return () => {
      cancel();
      for (const animation of hidden) {
        animation.cancel();
      }
    };
  }, [state]);

  return (
    skippableByTouch &&
    !done && (
      <button
        type="button"
        aria-label="演出を飛ばす"
        data-clear-finale-skip=""
        className="fixed inset-x-0 bottom-0 z-10 cursor-default bg-transparent"
        style={{ top: skipAreaTop }}
        onClick={finish}
      />
    )
  );
}
