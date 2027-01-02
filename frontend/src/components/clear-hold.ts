import { useEffect } from "react";

import { prefersReducedMotion } from "@/lib/motion";

/** クリアしてから、完成した盤面を見せて結果へ進むまで。 */
export type ClearHoldDurations = {
  animationMs: number;
  /** 動きを減らす設定のとき。演出を待つ時間を除く。 */
  reducedMotionMs: number;
};

/** `durations` は、描くたびに作り直さずに渡す。 */
export function useClearHold(
  clearing: boolean,
  durations: ClearHoldDurations,
  onComplete: (() => void) | undefined,
): void {
  useEffect(() => {
    if (!clearing) {
      return;
    }
    const timer = window.setTimeout(
      () => onComplete?.(),
      prefersReducedMotion()
        ? durations.reducedMotionMs
        : durations.animationMs,
    );
    return () => window.clearTimeout(timer);
  }, [clearing, durations, onComplete]);
}
