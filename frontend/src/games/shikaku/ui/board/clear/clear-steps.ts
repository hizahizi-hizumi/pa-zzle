import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

const MAXIMUM_STEP_COUNT = 5;

export type ShikakuClearSteps = {
  stepCount: number;
  /** `rectangles` と同じ並び。 */
  steps: readonly number[];
};

/** 左上から右下へ、四角をほぼ同じ数ずつの段に分ける。 */
export function listShikakuClearSteps(
  rectangles: readonly ShikakuRectangle[],
): ShikakuClearSteps {
  const stepCount = Math.min(MAXIMUM_STEP_COUNT, rectangles.length);
  const distances = rectangles.map(
    ({ top, left, height, width }) => top + height / 2 + left + width / 2,
  );
  const order = rectangles
    .map((_, index) => index)
    .sort((one, other) => (distances[one] ?? 0) - (distances[other] ?? 0));
  const steps = rectangles.map((_, index) =>
    Math.floor((order.indexOf(index) * stepCount) / rectangles.length),
  );
  return { stepCount, steps };
}
