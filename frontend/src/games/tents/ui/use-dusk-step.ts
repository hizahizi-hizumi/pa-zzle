import { useEffect, useRef, useState } from "react";

import {
  getDuskRatio,
  getSkippedDuskDurationMs,
} from "@/games/tents/ui/board/clear/clear-timing";

/** 昼から宵までの色を分ける段。替えるたびに画面全体のスタイルが計算し直されるので、境目が見えない範囲で少なくする。 */
export const DUSK_STEP_COUNT = 20;

/**
 * 暮れ始めてからの段。`playing` の間、0 から `DUSK_STEP_COUNT` まで進む。
 * `skipped` になったら、そこから残りを短く進める。
 */
export function useDuskStep(playing: boolean, skipped: boolean): number {
  const [step, setStep] = useState(0);
  const ratioRef = useRef(0);
  if (!playing && step !== 0) {
    setStep(0);
  }

  useEffect(() => {
    if (!playing) {
      ratioRef.current = 0;
      return;
    }
    const startRatio = ratioRef.current;
    // 盤面の動きと時計をそろえるため、最初に描くコマから数える。
    let startedAt: number | null = null;
    let frame = requestAnimationFrame(advance);
    function advance(now: number): void {
      startedAt ??= now;
      const elapsedMs = now - startedAt;
      ratioRef.current = skipped
        ? startRatio +
          (1 - startRatio) *
            Math.min(1, elapsedMs / getSkippedDuskDurationMs(startRatio))
        : getDuskRatio(elapsedMs);
      setStep(Math.floor(ratioRef.current * DUSK_STEP_COUNT));
      if (ratioRef.current < 1) {
        frame = requestAnimationFrame(advance);
      }
    }
    return () => cancelAnimationFrame(frame);
  }, [playing, skipped]);

  return step;
}
