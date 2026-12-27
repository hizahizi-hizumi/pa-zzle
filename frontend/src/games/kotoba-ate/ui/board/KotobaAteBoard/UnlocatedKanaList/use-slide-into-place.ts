import { type RefObject, useLayoutEffect, useRef } from "react";
import { KANA_CHANGE_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

/** 並びが増減したとき、残った物を跳ばさずに新しい位置まで送る。 */
export function useSlideIntoPlace(
  arrangementKey: string,
): RefObject<HTMLDivElement | null> {
  const listRef = useRef<HTMLDivElement>(null);
  const leftByItemRef = useRef(new Map<Element, number>());

  // biome-ignore lint/correctness/useExhaustiveDependencies: 並びの変化は、位置を測り直す合図としてだけ使う。
  useLayoutEffect(() => {
    const previousLefts = leftByItemRef.current;
    const lefts = new Map<Element, number>();
    for (const item of listRef.current?.querySelectorAll<HTMLElement>(
      ":scope > *",
    ) ?? []) {
      const left = item.offsetLeft;
      const previousLeft = previousLefts.get(item);
      lefts.set(item, left);
      if (
        previousLeft !== undefined &&
        previousLeft !== left &&
        !prefersReducedMotion()
      ) {
        item.animate?.(
          [{ translate: `${previousLeft - left}px` }, { translate: "0px" }],
          { duration: KANA_CHANGE_MS, easing: MOTION_EASING.standard },
        );
      }
    }
    leftByItemRef.current = lefts;
  }, [arrangementKey]);

  return listRef;
}
