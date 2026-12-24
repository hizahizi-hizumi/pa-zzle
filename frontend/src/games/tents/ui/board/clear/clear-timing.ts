import type { TentsClearLight } from "@/games/tents/ui/board/clear/clear-steps";

export const DUSK_DURATION_MS = 450;
export const LIGHT_DURATION_MS = 420;
/** 灯りの動きの中で、ともり切る所。 */
export const LIGHT_PEAK_OFFSET = 0.35;
export const EMBER_DURATION_MS = 700;

const FIRST_STEP_OFFSET_MS = 360;
const STEP_INTERVAL_MS = 300;
/** 段の中の5張りが、次の段より先にともり始める間隔。 */
const LIGHT_INTERVAL_MS = 50;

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

/** 全部の灯りがともった後、そろって明るくなる仕上げを始める時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return getStepOffsetMs(Math.max(0, stepCount - 1)) + LIGHT_DURATION_MS;
}
