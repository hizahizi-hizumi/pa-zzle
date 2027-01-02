import {
  isNonEmptyString,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  countNumberPyramidCells,
  getNumberPyramidRowRange,
  listNumberPyramidCellPositions,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import {
  findNumberPyramidViolations,
  listNumberPyramidViolatingCells,
} from "@/games/number-pyramid/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** `clues` は最初からある数だけを持つ。 */
export type NumberPyramidProblem = { clues: NumberPyramidBoard };

export const NUMBER_PYRAMID_GENERATOR_VERSION = "1";

export const numberPyramidBaseSizes = [4, 5, 6] as const;

export type NumberPyramidBaseSize = (typeof numberPyramidBaseSizes)[number];

export type NumberPyramidGenerationConditions = {
  baseSize: NumberPyramidBaseSize;
  clueCount: number;
};

/** `seed` は乱数の種ではなく、下の段の答えと、最初から見せるマスを書いたもの。それだけで問題が決まる。 */
export type NumberPyramidProblemIdentity = {
  generatorVersion: typeof NUMBER_PYRAMID_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: NumberPyramidGenerationConditions;
};

export type NumberPyramidRecordedProblemIdentity = RecordedProblemIdentity;

export type NumberPyramidIdentifiedProblem = {
  problem: NumberPyramidProblem;
  identity: NumberPyramidProblemIdentity;
};

export function isNumberPyramidBaseSize(
  value: unknown,
): value is NumberPyramidBaseSize {
  return numberPyramidBaseSizes.some((baseSize) => baseSize === value);
}

export function countNumberPyramidEmptyCells({
  clues,
}: NumberPyramidProblem): number {
  return clues.cells.filter((cell) => cell === null).length;
}

export function assertNumberPyramidProblem(
  problem: NumberPyramidProblem,
): void {
  const { clues } = problem;
  if (!isNumberPyramidBaseSize(clues.baseSize)) {
    throw new RangeError(
      `Unsupported number pyramid base size: ${clues.baseSize}`,
    );
  }
  if (clues.cells.length !== countNumberPyramidCells(clues.baseSize)) {
    throw new RangeError("Number pyramid clues must cover the pyramid");
  }
  if (countNumberPyramidEmptyCells(problem) === 0) {
    throw new RangeError("Number pyramid problem must have an empty cell");
  }
  const positions = listNumberPyramidCellPositions(clues.baseSize);
  const outOfRange = clues.cells.some(function isOutOfRange(value, cellIndex) {
    const { minimum, maximum } = getNumberPyramidRowRange(
      positions[cellIndex]?.row ?? 0,
    );
    return value !== null && (value < minimum || value > maximum);
  });
  if (outOfRange) {
    throw new RangeError("Number pyramid clues must fit their rows");
  }
  if (
    listNumberPyramidViolatingCells(findNumberPyramidViolations(clues, null))
      .size > 0
  ) {
    throw new RangeError("Number pyramid clues must not break the rules");
  }
}

export function isCurrentNumberPyramidProblemIdentity(
  value: unknown,
): value is NumberPyramidProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === NUMBER_PYRAMID_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isRecordObject(value.conditions) &&
    isNumberPyramidBaseSize(value.conditions.baseSize) &&
    isPositiveInteger(value.conditions.clueCount)
  );
}

export function isNumberPyramidRecordedProblemIdentity(
  value: unknown,
): value is NumberPyramidRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: NUMBER_PYRAMID_GENERATOR_VERSION,
    isProblemIdentity: isCurrentNumberPyramidProblemIdentity,
  });
}
