import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  LightsOffDifficultyAnalysis,
  LightsOffDifficultyFeatures,
} from "@/games/lights-off/problem/difficulty-analysis";

export type LightsOffDifficulty = DifficultyLevel;

/** 各特徴の数え方は `LightsOffDifficultyFeatures` を参照。 */
export type LightsOffLevelCombination = Pick<
  LightsOffDifficultyFeatures,
  "glance"
> &
  Record<
    | "size"
    | "holeCount"
    | "chaseStartCount"
    | "minimumPressCount"
    | "readingDepth"
    | "heaviestStepCellCount",
    NumericRange
  >;

export const LIGHTS_OFF_NON_SQUARE_MINIMUM_CHASE_STARTS = 2;

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/**
 * レベルは `glance`・`readingDepth`・`heaviestStepCellCount` と、四角い盤かで分ける。どのレベルの組み合わせも重ならない。
 * 盤の大きさと押す数は許す範囲で、隣のレベルと重ねる。境界は人間の実プレイで確かめる前の暫定値。
 */
export const lightsOffLevelCombinations = {
  "1": {
    size: between(5, 6),
    holeCount: exactly(0),
    chaseStartCount: atLeast(1),
    minimumPressCount: between(4, 5),
    glance: "sometimes",
    readingDepth: exactly(0),
    heaviestStepCellCount: exactly(1),
  },
  "2": {
    size: between(6, 7),
    holeCount: exactly(0),
    chaseStartCount: atLeast(1),
    minimumPressCount: between(5, 6),
    glance: "never",
    readingDepth: exactly(0),
    heaviestStepCellCount: exactly(1),
  },
  "3": {
    size: between(6, 7),
    holeCount: exactly(0),
    chaseStartCount: atLeast(1),
    minimumPressCount: between(5, 7),
    glance: "never",
    readingDepth: between(1, 4),
    heaviestStepCellCount: between(2, 13),
  },
  "4": {
    size: between(6, 7),
    holeCount: atLeast(1),
    chaseStartCount: atLeast(LIGHTS_OFF_NON_SQUARE_MINIMUM_CHASE_STARTS),
    minimumPressCount: between(6, 8),
    glance: "never",
    readingDepth: between(1, 2),
    heaviestStepCellCount: between(2, 6),
  },
  "5": {
    size: between(6, 7),
    holeCount: atLeast(1),
    chaseStartCount: atLeast(LIGHTS_OFF_NON_SQUARE_MINIMUM_CHASE_STARTS),
    minimumPressCount: between(6, 8),
    glance: "never",
    readingDepth: between(3, 4),
    heaviestStepCellCount: between(7, 13),
  },
} as const satisfies Record<LightsOffDifficulty, LightsOffLevelCombination>;

export type LightsOffDifficultyAssessment = DifficultyAssessment<{
  classified: { features: LightsOffDifficultyFeatures };
  outOfRange: {
    reason: "unlisted-combination";
    features: LightsOffDifficultyFeatures;
  };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  features: LightsOffDifficultyFeatures,
  { glance, ...ranges }: LightsOffLevelCombination,
): boolean {
  return (
    features.glance === glance &&
    (Object.keys(ranges) as (keyof typeof ranges)[]).every((key) =>
      isInNumericRange(features[key], ranges[key]),
    )
  );
}

export function assessLightsOffDifficulty(
  analysis: LightsOffDifficultyAnalysis,
): LightsOffDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { features } = analysis;
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, lightsOffLevelCombinations[id]),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason: "unlisted-combination", features };
}
