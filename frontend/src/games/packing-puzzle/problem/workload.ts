import {
  createPackingPuzzleSolution,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import { isPositiveInteger, isRecordObject } from "@/lib/type-guards";

/** 解き切るのに要る作業の量。`rotationCount` は、全部のピースを答えの向きにするのに最低限要る、回す回数の合計。 */
export type PackingPuzzleWorkload = {
  pieceCount: number;
  rotationCount: number;
};

export function measurePackingPuzzleWorkload(
  identity: PackingPuzzleProblemIdentity,
): PackingPuzzleWorkload {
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
    isPositiveInteger(value.rotationCount)
  );
}
