import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { playWipe } from "@/games/rule-motion";
import { prefersReducedMotion, waitForAnimations } from "@/lib/motion";

type WipeBox = NonNullable<NonNullable<Parameters<typeof playWipe>[1]>["box"]>;

type RuleSwapOptions<Value> = {
  /** これが変わったときだけ、境目を通して替える。 */
  swapKey: string;
  value: Value;
  /** 境目を通す範囲。省くと、物の大きさいっぱいに通す。 */
  getBox?: (element: Element, before: Value, after: Value) => WipeBox;
  /** 前の姿を、境目より手前まで残す幅。2つの姿の両方にある面に、後ろが細く透けないようにする。 */
  seamOverlap?: number;
};

type RuleSwap<Value, Target extends Element> = {
  /** 替わる前の姿。境目が通り終えるまで、`leavingRef` を付けて新しい姿と同じ所に描く。 */
  leaving: { value: Value } | null;
  leavingRef: RefObject<Target | null>;
  enteringRef: RefObject<Target | null>;
};

/** 物が別の姿に替わるとき、1本の境目の片側に前の姿、もう片側に新しい姿を見せる。描き始めの姿では動かさない。 */
export function useRuleSwap<Value, Target extends Element>({
  swapKey,
  value,
  getBox,
  seamOverlap = 0,
}: RuleSwapOptions<Value>): RuleSwap<Value, Target> {
  const enteringRef = useRef<Target>(null);
  const leavingRef = useRef<Target>(null);
  const shownRef = useRef({ swapKey, value });
  const [swap, setSwap] = useState<{ value: Value; after: Value } | null>(null);
  const getBoxRef = useRef(getBox);

  useLayoutEffect(() => {
    getBoxRef.current = getBox;
    const shown = shownRef.current;
    shownRef.current = { swapKey, value };
    if (
      shown.swapKey !== swapKey &&
      typeof enteringRef.current?.animate === "function" &&
      !prefersReducedMotion()
    ) {
      // 続けて替えたときは、前の動きを打ち切り、直前に入れた姿から替え直す。
      setSwap({ value: shown.value, after: value });
    }
  });

  useLayoutEffect(() => {
    const entering = enteringRef.current;
    if (swap === null || entering === null) {
      return;
    }
    const box = getBoxRef.current?.(entering, swap.value, swap.after);
    const animations = [
      playWipe(entering, { box }),
      playWipe(leavingRef.current, {
        box: box && { ...box, left: box.left - seamOverlap },
        disappear: true,
        fill: "both",
      }),
    ].filter((animation) => animation !== null);
    const stopWaiting = waitForAnimations(animations, () => setSwap(null));
    return () => {
      stopWaiting();
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [swap, seamOverlap]);

  return { leaving: swap, leavingRef, enteringRef };
}
