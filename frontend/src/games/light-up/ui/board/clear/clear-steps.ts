import { listLightUpSightIndices } from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

export type LightUpClearSteps = {
  stepCount: number;
  bulbSteps: readonly (number | null)[];
  floorSteps: readonly (number | null)[];
};

const MINIMUM_CLEAR_STEP_COUNT = 3;
const MAXIMUM_CLEAR_STEP_COUNT = 5;
/** 7〜26台のカメラを3〜5段にする。 */
const BULBS_PER_CLEAR_STEP = 5;

/** カメラごとに1段にすると 10×10 では20段を超え、床が白くなる動きと音が機械的に続くので、3〜5段にまとめる。 */
export function listLightUpClearSteps(
  size: number,
  cells: readonly LightUpCellView[],
): LightUpClearSteps {
  const bulbIndices = cells.flatMap(({ placement }, cellIndex) =>
    placement === "bulb" ? [cellIndex] : [],
  );
  const stepCount = Math.min(
    bulbIndices.length,
    Math.max(
      MINIMUM_CLEAR_STEP_COUNT,
      Math.min(
        MAXIMUM_CLEAR_STEP_COUNT,
        Math.ceil(bulbIndices.length / BULBS_PER_CLEAR_STEP),
      ),
    ),
  );
  const bulbSteps: (number | null)[] = cells.map(() => null);
  const floorSteps: (number | null)[] = cells.map(() => null);
  const board = { size, squares: cells.map(({ square }) => square) };
  bulbIndices.forEach((bulbIndex, order) => {
    const step = Math.floor((order * stepCount) / bulbIndices.length);
    bulbSteps[bulbIndex] = step;
    for (const cellIndex of [
      bulbIndex,
      ...listLightUpSightIndices(board, bulbIndex),
    ]) {
      floorSteps[cellIndex] = Math.min(floorSteps[cellIndex] ?? step, step);
    }
  });
  return { stepCount, bulbSteps, floorSteps };
}
