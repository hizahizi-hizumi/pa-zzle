import {
  getFirstOrderInClearStep,
  getTentsClearStepCount,
  type TentsClearLight,
} from "@/games/tents/ui/board/clear/clear-steps";

/** 暮れの縁が、画面の上端から下端まで降りる時間。 */
export const DUSK_DURATION_MS = 480;
export const LIGHT_DURATION_MS = 420;
/** 灯りの動きの中で、ともり切る所。 */
export const LIGHT_PEAK_OFFSET = 0.35;
export const EMBER_DURATION_MS = 700;

const FIRST_STEP_OFFSET_MS = 360;
const STEP_INTERVAL_MS = 300;
/** 段の中の5張りが、次の段より先にともり始める間隔。 */
const LIGHT_INTERVAL_MS = 40;

/** 画面の `rect` の所を、暮れの縁が通る時刻と長さ。盤面と、盤面の外の野原を、1本の縁で続けて暮れさせる。 */
export function getDuskTiming(
  { top, height }: Pick<DOMRect, "top" | "height">,
  screenHeight: number,
): { delay: number; duration: number } {
  const durationPerPixel = DUSK_DURATION_MS / Math.max(1, screenHeight);
  return {
    delay: Math.max(0, top) * durationPerPixel,
    duration: height * durationPerPixel,
  };
}

function getStepOffsetMs(step: number): number {
  return FIRST_STEP_OFFSET_MS + step * STEP_INTERVAL_MS;
}

export function getClearLightOffsetMs({
  step,
  orderInStep,
}: Pick<TentsClearLight, "step" | "orderInStep">): number {
  return getStepOffsetMs(step) + orderInStep * LIGHT_INTERVAL_MS;
}

/** 段の最初の灯りがともり切る時刻。段の音はここに合わせる。 */
export function getClearStepPeakMs(step: number): number {
  return getStepOffsetMs(step) + LIGHT_DURATION_MS * LIGHT_PEAK_OFFSET;
}

/** 最後の木まで灯りが届いた後、そろって明るくなる仕上げを始める時刻。 */
export function getClearFinishOffsetMs(tentCount: number): number {
  const lastStep = Math.max(0, getTentsClearStepCount(tentCount) - 1);
  const lastLight = {
    step: lastStep,
    orderInStep: tentCount - 1 - getFirstOrderInClearStep(lastStep, tentCount),
  };
  return getClearLightOffsetMs(lastLight) + LIGHT_DURATION_MS;
}
