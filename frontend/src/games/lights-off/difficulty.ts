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
    "size" | "minimumPressCount" | "readingDepth" | "heaviestStepCellCount",
    NumericRange
  >;

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/**
 * 上のレベルへ、読み方を1つずつ足す。十字に見える所を押すだけ → 重なって欠けた十字を見分ける → 十字に見える所が外れで、消えている
 * マスから決める → 仮に押して1、2回先で食い違う → 仮に押して3、4回先まで追う。
 * - レベルは `glance`・`readingDepth`・`heaviestStepCellCount` で分ける。どのレベルの組み合わせも重ならない。
 * - 盤の大きさと押す数は許す範囲で、隣のレベルと重ねる。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const lightsOffLevelCombinations = {
  "1": {
    size: between(5, 6),
    minimumPressCount: between(3, 5),
    glance: "always",
    readingDepth: exactly(0),
    heaviestStepCellCount: exactly(1),
  },
  "2": {
    size: between(5, 6),
    minimumPressCount: between(4, 5),
    glance: "sometimes",
    readingDepth: exactly(0),
    heaviestStepCellCount: exactly(1),
  },
  "3": {
    size: between(6, 7),
    minimumPressCount: between(5, 6),
    glance: "never",
    readingDepth: exactly(0),
    heaviestStepCellCount: exactly(1),
  },
  "4": {
    size: between(6, 7),
    minimumPressCount: between(5, 7),
    glance: "never",
    readingDepth: between(1, 2),
    heaviestStepCellCount: between(2, 6),
  },
  "5": {
    size: between(6, 7),
    minimumPressCount: between(5, 7),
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
