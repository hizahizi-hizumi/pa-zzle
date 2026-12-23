import { useEffect, useState } from "react";

import {
  DUSK_DELAY_MS,
  DUSK_DURATION_MS,
} from "@/games/tents/ui/board/clear/clear-timing";

/** 昼から宵までの色を分ける段。替えるたびに画面全体のスタイルが計算し直されるので、境目が見えない範囲で少なくする。 */
export const DUSK_STEP_COUNT = 20;

/** 暮れ始めてからの段。`playing` の間、0 から `DUSK_STEP_COUNT` まで進む。 */
export function useDuskStep(playing: boolean): number {
  const [step, setStep] = useState(0);
  if (!playing && step !== 0) {
    setStep(0);
  }

  useEffect(() => {
    if (!playing) {
      return;
    }
    // 盤面の動きと時計をそろえるため、最初に描くコマから数える。
    let startedAt: number | null = null;
    let frame = requestAnimationFrame(advance);
    function advance(now: number): void {
      startedAt ??= now;
      const elapsedMs = now - startedAt - DUSK_DELAY_MS;
      const ratio = Math.min(1, Math.max(0, elapsedMs / DUSK_DURATION_MS));
      setStep(Math.floor(ratio * DUSK_STEP_COUNT));
      if (ratio < 1) {
        frame = requestAnimationFrame(advance);
      }
    }
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  return step;
}
