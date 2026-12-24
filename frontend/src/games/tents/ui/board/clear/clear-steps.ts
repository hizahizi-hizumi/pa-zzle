import { listTentsPairs, type TentsPair } from "@/games/tents/puzzle/rules";
import type { TentsBoardView } from "@/games/tents/session/session";

export type TentsClearLight = TentsPair & { step: number; orderInStep: number };

const MINIMUM_CLEAR_STEP_COUNT = 3;
const MAXIMUM_CLEAR_STEP_COUNT = 5;
const TENTS_PER_CLEAR_STEP = 5;

/** テントごとに音を鳴らすと 10×10 では20回ほど続くので、3〜5段にまとめる。 */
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

/** 段の最初に灯りをともすテントが、全体の何番目か。 */
export function getFirstOrderInClearStep(
  step: number,
  tentCount: number,
): number {
  return Math.ceil((step * tentCount) / getTentsClearStepCount(tentCount));
}

/** テントに灯りをともす順。上の行から並べ、段に分ける。 */
export function listTentsClearLights({
  size,
  cells,
}: TentsBoardView): TentsClearLight[] {
  const pairs = listTentsPairs(
    { size, squares: cells.map(({ square }) => square) },
    cells.map(({ placement }) => placement),
  ).sort((left, right) => left.tentIndex - right.tentIndex);
  const stepCount = getTentsClearStepCount(pairs.length);

  return pairs.map(function assignStep(pair, order) {
    const step = Math.floor((order * stepCount) / pairs.length);
    return {
      ...pair,
      step,
      orderInStep: order - getFirstOrderInClearStep(step, pairs.length),
    };
  });
}
