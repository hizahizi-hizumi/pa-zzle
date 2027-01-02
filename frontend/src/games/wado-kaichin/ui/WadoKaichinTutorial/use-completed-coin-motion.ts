import { type RefObject, useLayoutEffect, useRef } from "react";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const COIN_SETTLE_MS = 400;

/** 完成の振り返りで並べ方が変わるとき、硬貨を前の位置と大きさから移す。 */
export function useCompletedCoinMotion(
  coinRef: RefObject<HTMLElement | null>,
  completed: boolean,
): void {
  const rectRef = useRef<DOMRect | null>(null);
  const settledRef = useRef(completed);

  // 並べ方が変わる直前の位置は、変わった後には測れないので、描くたびに覚えておく。
  useLayoutEffect(() => {
    const coin = coinRef.current;
    if (!coin) {
      return;
    }
    const previous = rectRef.current;
    const current = coin.getBoundingClientRect();
    rectRef.current = current;
    const justCompleted = completed && !settledRef.current;
    settledRef.current = completed;
    if (
      !justCompleted ||
      previous === null ||
      current.width === 0 ||
      prefersReducedMotion() ||
      typeof coin.animate !== "function"
    ) {
      return;
    }
    coin.animate(
      [
        {
          transform: `translate(${previous.left - current.left}px, ${previous.top - current.top}px) scale(${previous.width / current.width})`,
          transformOrigin: "0 0",
        },
        { transform: "none", transformOrigin: "0 0" },
      ],
      { duration: COIN_SETTLE_MS, easing: MOTION_EASING.standard },
    );
  });
}
