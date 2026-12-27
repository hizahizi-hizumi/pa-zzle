import {
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createPackingPuzzleSolution,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";

type PackingPuzzleHandlingWorkload = {
  pieceCount: number;
  /** 全部のピースを答えの向きにするのに最低限要る、回す回数の合計。 */
  rotationCount: number;
};

/** 読んで詰め切るのに要る、作業の量と読みの量。読みの量は `PackingPuzzleReadingWorkload`。 */
export type PackingPuzzleWorkload = PackingPuzzleHandlingWorkload & {
  lookaheadStepCount: number;
  imaginedPlacementCount: number;
};

export function measurePackingPuzzleHandlingWorkload(
  identity: PackingPuzzleProblemIdentity,
): PackingPuzzleHandlingWorkload {
  const solution = createPackingPuzzleSolution(identity);
  return {
    pieceCount: solution.length,
    rotationCount: solution.reduce((sum, { rotation }) => sum + rotation, 0),
  };
}

export function isPackingPuzzleWorkload(
  value: unknown,
): value is PackingPuzzleWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.pieceCount) &&
    isPositiveInteger(value.rotationCount) &&
    isNonNegativeInteger(value.lookaheadStepCount) &&
    isNonNegativeInteger(value.imaginedPlacementCount)
  );
}

export function isPackingPuzzleWorkloadOfIdentity(
  { pieceCount, rotationCount }: PackingPuzzleWorkload,
  identity: PackingPuzzleProblemIdentity,
): boolean {
  const handling = measurePackingPuzzleHandlingWorkload(identity);
  return (
    pieceCount === handling.pieceCount &&
    rotationCount === handling.rotationCount
  );
}
