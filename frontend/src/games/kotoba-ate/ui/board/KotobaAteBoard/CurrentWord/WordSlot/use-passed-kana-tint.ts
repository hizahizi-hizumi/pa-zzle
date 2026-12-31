import { type RefObject, useLayoutEffect, useRef } from "react";
import { PASSED_KANA_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";

const tinted = { color: "var(--play-own-color)" };

/** 分かった文字を打って通り過ぎたとき、その文字を打った文字の色で少しの間だけ見せる。 */
export function usePassedKanaTint(
  passedOperationId: number | null,
): RefObject<HTMLSpanElement | null> {
  const kanaRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (passedOperationId === null) {
      return;
    }
    // 続けて打っても見えるよう、次の操作では止めない。
    kanaRef.current?.animate?.([tinted, tinted], PASSED_KANA_MS);
  }, [passedOperationId]);

  return kanaRef;
}
