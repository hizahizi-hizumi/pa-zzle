const MINIMUM_CLEAR_STEP_COUNT = 3;
const MAXIMUM_CLEAR_STEP_COUNT = 5;
const TENTS_PER_CLEAR_STEP = 5;

/** 完成の音を上げていく段の数。テントごとに音を鳴らすと 10×10 では20回ほど続くので、3〜5段にまとめる。 */
export function getTentsClearStepCount(tentCount: number): number {
  return Math.min(
    tentCount,
    Math.max(
      MINIMUM_CLEAR_STEP_COUNT,
      Math.min(
        MAXIMUM_CLEAR_STEP_COUNT,
        Math.ceil(tentCount / TENTS_PER_CLEAR_STEP),
      ),
    ),
  );
}
