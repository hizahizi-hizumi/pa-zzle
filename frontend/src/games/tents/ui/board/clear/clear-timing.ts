import {
  getFirstOrderInClearStep,
  getTentsClearStepCount,
  type TentsClearPair,
} from "@/games/tents/ui/board/clear/clear-steps";

/** 組の木とテントが、一度ふくらんで戻るまで。 */
export const PAIR_DURATION_MS = 420;
/** 組の動きの中で、いちばんふくらむ所。 */
export const PAIR_PEAK_OFFSET = 0.35;
export const FINISH_DURATION_MS = 700;

/** 最後のテントを張り終えるのを見せてから、最初の組を動かす。 */
const FIRST_STEP_OFFSET_MS = 260;
const STEP_INTERVAL_MS = 270;
/** 段の中の組が、次の段より先に動き始める間隔。 */
const PAIR_INTERVAL_MS = 40;

function getStepOffsetMs(step: number): number {
  return FIRST_STEP_OFFSET_MS + step * STEP_INTERVAL_MS;
}

export function getClearPairOffsetMs({
  step,
  orderInStep,
}: Pick<TentsClearPair, "step" | "orderInStep">): number {
  return getStepOffsetMs(step) + orderInStep * PAIR_INTERVAL_MS;
}

/** 段の最初の組がふくらみ切る時刻。段の音はここに合わせる。 */
export function getClearStepPeakMs(step: number): number {
  return getStepOffsetMs(step) + PAIR_DURATION_MS * PAIR_PEAK_OFFSET;
}

/** 最後の組が動き終えた後、すべての組がそろってふくらむ仕上げを始める時刻。 */
export function getClearFinishOffsetMs(tentCount: number): number {
  const lastStep = Math.max(0, getTentsClearStepCount(tentCount) - 1);
  const lastPair = {
    step: lastStep,
    orderInStep: tentCount - 1 - getFirstOrderInClearStep(lastStep, tentCount),
  };
  return getClearPairOffsetMs(lastPair) + PAIR_DURATION_MS;
}
