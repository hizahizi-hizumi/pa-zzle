import {
  getFirstOrderInClearStep,
  getTentsClearStepCount,
  type TentsClearLight,
} from "@/games/tents/ui/board/clear/clear-steps";

/** 最後に張ったテントを、昼のまま見せておく時間。 */
export const DUSK_DELAY_MS = 200;
/** 昼から夕焼けを通って夜になるまで。急に暗くならないよう、灯りがともり始めてもまだ暮れ続ける長さにする。 */
export const DUSK_DURATION_MS = 1300;
/** 昼のうちに演出を飛ばしたときに、夜まで暮れさせる時間。 */
const SKIPPED_FULL_DUSK_DURATION_MS = 700;
/** 夜になってから飛ばしたときに、残りの灯りをともす時間。 */
const SKIPPED_MINIMUM_DURATION_MS = 200;

/** 演出を飛ばしたときに、残りを移り変わらせる時間。どこで飛ばしても同じくらいの速さで暗くなるよう、残りの暮れに合わせる。 */
export function getSkippedDuskDurationMs(duskRatio: number): number {
  return Math.max(
    SKIPPED_MINIMUM_DURATION_MS,
    SKIPPED_FULL_DUSK_DURATION_MS * (1 - duskRatio),
  );
}

/** 暮れ具合。昼が 0、夜が 1。 */
export function getDuskRatio(elapsedMs: number): number {
  return Math.min(
    1,
    Math.max(0, (elapsedMs - DUSK_DELAY_MS) / DUSK_DURATION_MS),
  );
}

/** すっかり夜になる時刻。 */
export const NIGHT_OFFSET_MS = DUSK_DELAY_MS + DUSK_DURATION_MS;
/** 暮れていく間で、夕焼けになる所。 */
export const EVENING_OFFSET = 0.32;

export const LIGHT_DURATION_MS = 420;
/** 灯りの動きの中で、ともり切る所。 */
export const LIGHT_PEAK_OFFSET = 0.35;
export const EMBER_DURATION_MS = 700;

const FIRST_STEP_OFFSET_MS = 800;
const STEP_INTERVAL_MS = 270;
/** 段の中の5張りが、次の段より先にともり始める間隔。 */
const LIGHT_INTERVAL_MS = 40;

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
