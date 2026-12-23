import { useLayoutEffect, useRef } from "react";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

/** 並びが増減したとき、残った物を跳ばさず、新しい位置まで送る。 */
export function useSlideIntoPlace(contentKey: string) {
  const ref = useRef<HTMLDivElement>(null);
  const lefts = useRef(new Map<Element, number>());

  // biome-ignore lint/correctness/useExhaustiveDependencies: 並びが変わるたびに測り直す。
  useLayoutEffect(() => {
    const next = new Map<Element, number>();
    for (const child of ref.current?.children ?? []) {
      const left = (child as HTMLElement).offsetLeft;
      const before = lefts.current.get(child);
      next.set(child, left);
      if (before !== undefined && before !== left && !prefersReducedMotion()) {
        child.animate(
          [{ translate: `${before - left}px` }, { translate: "0px" }],
          { duration: 280, easing: MOTION_EASING.standard },
        );
      }
    }
    lefts.current = next;
  }, [contentKey]);

  return ref;
}
