import { listLightUpSightIndices } from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

/**
 * 完成演出で、電球と床がともる段。
 * - `bulbSteps`: 電球のマスの段。電球の無いマスは `null`。
 * - `floorSteps`: 床のマスの段。そのマスを照らす電球のうち、いちばん早い段。
 */
export type LightUpClearSteps = {
  stepCount: number;
  bulbSteps: readonly (number | null)[];
  floorSteps: readonly (number | null)[];
};

const MINIMUM_CLEAR_STEP_COUNT = 3;
const MAXIMUM_CLEAR_STEP_COUNT = 5;
/** 1段にまとめる電球の数の目安。7〜26個の電球を3〜5段にする。 */
const BULBS_PER_CLEAR_STEP = 5;

/**
 * 電球を上の行から順に、3〜5段にまとめる。電球ごとに1段にすると 10×10 では20段を超え、ともる動きと音が機械的に続くため。
 */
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
