import { type RefObject, useLayoutEffect, useRef } from "react";
import { PASSED_KANA_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const tinted = { color: "var(--play-own-color)" };

/** 分かった文字を打って通り過ぎたとき、その文字を打った文字の色へ一度変えて戻す。 */
export function usePassedKanaTint(
  passedOperationId: number | null,
): RefObject<HTMLSpanElement | null> {
  const kanaRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (passedOperationId === null) {
      return;
    }
    // 続けて打っても見えるよう、次の操作では止めない。
    kanaRef.current?.animate?.(
      // 動きを減らす設定では、間の色を見せずに、替わった色だけを同じ間見せる。
      prefersReducedMotion()
        ? [tinted, tinted]
        : [{}, { ...tinted, offset: 0.25 }, { ...tinted, offset: 0.5 }, {}],
      { duration: PASSED_KANA_MS, easing: MOTION_EASING.standard },
    );
  }, [passedOperationId]);

  return kanaRef;
}
