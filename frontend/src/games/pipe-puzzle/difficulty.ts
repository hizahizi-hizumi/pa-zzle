import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  PipePuzzleDifficultyAnalysis,
  PipePuzzleDifficultyFeatures,
} from "@/games/pipe-puzzle/problem/difficulty-analysis";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";

export type PipePuzzleDifficulty = DifficultyLevel;

export type PipePuzzleLevelCombination = Record<
  keyof PipePuzzleDifficultyFeatures,
  NumericRange
>;

export type PipePuzzleDifficultyAssessment = DifficultyAssessment<{
  classified: { features: PipePuzzleDifficultyFeatures };
  outOfRange: {
    reason: "unlisted-combination";
    features: PipePuzzleDifficultyFeatures;
  };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

const none: NumericRange = { minimum: 0, maximum: 0 };

const unbounded: NumericRange = {
  minimum: 0,
  maximum: Number.POSITIVE_INFINITY,
};

export function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function atMost(maximum: number): NumericRange {
  return { minimum: 0, maximum };
}

/**
 * 問題集に採るまっすぐのパイプの割合の下限。
 * 難しくするほど減るので、レベル 3 から上は基準表にも入れる。レベル 1・2 は、難しさに関わらないので採るときだけに使う。
 */
export const PIPE_PUZZLE_MINIMUM_STRAIGHT_RATIO = 0.08;

const noTrial = {
  trialCount: none,
  deepestTrialStepCount: none,
  widestTrialPipeCount: none,
  deepTrialCount: none,
  wideTrialCount: none,
  trialPipeRatio: none,
  straightPipeRatio: unbounded,
  blindSolveChance: unbounded,
} as const satisfies Partial<PipePuzzleLevelCombination>;

const anyShapeReading = {
  shapeReadingCount: unbounded,
  shapePipeRatio: unbounded,
  straightPipeRatio: atLeast(PIPE_PUZZLE_MINIMUM_STRAIGHT_RATIO),
} as const satisfies Partial<PipePuzzleLevelCombination>;

export const pipePuzzleLevelCombinations = {
  "1": {
    ...noTrial,
    shapeReadingCount: none,
    shapePipeRatio: none,
  },
  "2": {
    ...noTrial,
    shapeReadingCount: atLeast(2),
    shapePipeRatio: atLeast(0.15),
  },
  "3": {
    ...anyShapeReading,
    trialCount: { minimum: 2, maximum: 4 },
    deepestTrialStepCount: { minimum: 1, maximum: 2 },
    widestTrialPipeCount: { minimum: 2, maximum: 3 },
    deepTrialCount: none,
    wideTrialCount: none,
    trialPipeRatio: atLeast(0.2),
    blindSolveChance: atMost(0.5),
  },
  "4": {
    ...anyShapeReading,
    trialCount: { minimum: 3, maximum: 9 },
    deepestTrialStepCount: { minimum: 2, maximum: 2 },
    widestTrialPipeCount: { minimum: 4, maximum: 5 },
    deepTrialCount: none,
    wideTrialCount: atLeast(2),
    trialPipeRatio: atLeast(0.35),
    blindSolveChance: atMost(0.35),
  },
  "5": {
    ...anyShapeReading,
    trialCount: { minimum: 4, maximum: 14 },
    deepestTrialStepCount: { minimum: 3, maximum: 4 },
    widestTrialPipeCount: { minimum: 5, maximum: 8 },
    deepTrialCount: atLeast(2),
    wideTrialCount: unbounded,
    trialPipeRatio: atLeast(0.5),
    blindSolveChance: atMost(0.25),
  },
} as const satisfies Record<PipePuzzleDifficulty, PipePuzzleLevelCombination>;

function matchesCombination(
  features: PipePuzzleDifficultyFeatures,
  combination: PipePuzzleLevelCombination,
): boolean {
  return (
    Object.keys(combination) as (keyof PipePuzzleDifficultyFeatures)[]
  ).every((key) => isInNumericRange(features[key], combination[key]));
}

export function assessPipePuzzleDifficulty(
  analysis: PipePuzzleDifficultyAnalysis,
): PipePuzzleDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      const { features } = analysis;
      const difficulty = difficultyLevels.find(({ id }) =>
        matchesCombination(features, pipePuzzleLevelCombinations[id]),
      )?.id;
      return difficulty
        ? { status: "classified", difficulty, features }
        : { status: "out-of-range", reason: "unlisted-combination", features };
    }
  }
}

/** そのレベルで出す盤の大きさ。隣のレベルと重ねながら、8×10 まで広げる。 */
export const pipePuzzleBoardSizes = {
  "1": [
    { columns: 5, rows: 5 },
    { columns: 6, rows: 6 },
  ],
  "2": [
    { columns: 6, rows: 6 },
    { columns: 7, rows: 7 },
  ],
  "3": [
    { columns: 7, rows: 7 },
    { columns: 7, rows: 9 },
  ],
  "4": [
    { columns: 7, rows: 9 },
    { columns: 8, rows: 8 },
    { columns: 8, rows: 10 },
  ],
  "5": [
    { columns: 8, rows: 8 },
    { columns: 8, rows: 10 },
  ],
} as const satisfies Record<
  PipePuzzleDifficulty,
  readonly Pick<PipePuzzleBoard, "columns" | "rows">[]
>;
