import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import { listFukumenzanLetters } from "@/games/fukumenzan/puzzle/equation";
import {
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

export type FukumenzanWorkload = {
  letterCount: number;
  letterCellCount: number;
  splitCount: number;
};

export function measureFukumenzanWorkload(
  problem: FukumenzanProblem,
  splitCount: number,
): FukumenzanWorkload {
  return {
    letterCount: listFukumenzanLetters(problem).length,
    letterCellCount: [...problem.addends, problem.result].join("").length,
    splitCount,
  };
}

export function isFukumenzanWorkload(
  value: unknown,
): value is FukumenzanWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.letterCount) &&
    isPositiveInteger(value.letterCellCount) &&
    value.letterCount <= value.letterCellCount &&
    isNonNegativeInteger(value.splitCount)
  );
}
