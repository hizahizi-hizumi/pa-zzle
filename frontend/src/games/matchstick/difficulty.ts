import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NumericRange,
} from "@/games/difficulty";
import type {
  MatchstickDifficultyAnalysis,
  MatchstickDifficultyFeatures,
  MatchstickInvalidReason,
} from "@/games/matchstick/problem/difficulty-analysis";
import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";

export type MatchstickDifficulty = DifficultyLevel;

/** 各特徴の数え方は `MatchstickDifficultyFeatures` を参照。 */
export type MatchstickLevelCombination = {
  moveLimit: MatchstickMoveLimit;
} & Record<
  "changedCharacterCount" | "calculationCount" | "unfilteredCalculationCount",
  NumericRange
>;

const anyCount: NumericRange = {
  minimum: 0,
  maximum: Number.POSITIVE_INFINITY,
};

/**
 * 境目は、人が遊んで確かめる前の暫定値。計算する式の数は 0.5 きざみなので、どのレベルの範囲も、隣とすき間なく続くか重なる。
 * 式の長さはどのレベルでも同じ範囲を許す。長くしても計算が増えるだけで、一緒に変わる字は増えない。
 * 記号が変わるかどうかでは分けない。分けると、レベルを見ただけで記号が変わると分かる。
 */
export const matchstickLevelCombinations = {
  "1": {
    // 1本だけ動かす問題は、式を長くしても、読める式を順に試すだけで解ける。
    moveLimit: 1,
    changedCharacterCount: { minimum: 1, maximum: 2 },
    calculationCount: { minimum: 1, maximum: 5.5 },
    unfilteredCalculationCount: anyCount,
  },
  "2": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 2, maximum: 2 },
    calculationCount: { minimum: 5, maximum: 11.5 },
    unfilteredCalculationCount: anyCount,
  },
  "3": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 2, maximum: 3 },
    calculationCount: { minimum: 12, maximum: 19.5 },
    unfilteredCalculationCount: anyCount,
  },
  "4": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 3, maximum: 4 },
    calculationCount: { minimum: 20, maximum: 34.5 },
    unfilteredCalculationCount: anyCount,
  },
  "5": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 3, maximum: 4 },
    calculationCount: { minimum: 35, maximum: 69.5 },
    // 位で絞ることに気づかない人にも、レベル4より軽くならないようにする。
    unfilteredCalculationCount: {
      minimum: 65,
      maximum: Number.POSITIVE_INFINITY,
    },
  },
} as const satisfies Record<MatchstickDifficulty, MatchstickLevelCombination>;

/** 考えて絞っても、読める式を順に試すのと手間がほとんど変わらない問題を外す境。 */
const MINIMUM_READING_GAIN = 1.5;

export type MatchstickOutOfRangeReason =
  | "plain-answer"
  | "little-reading-gain"
  | "unlisted-combination";

export type MatchstickDifficultyAssessment = DifficultyAssessment<{
  classified: { features: MatchstickDifficultyFeatures };
  outOfRange: {
    reason: MatchstickOutOfRangeReason;
    features: MatchstickDifficultyFeatures;
  };
  unsupported: never;
  invalid: { reason: MatchstickInvalidReason };
}>;

function findLevel(
  features: MatchstickDifficultyFeatures,
): MatchstickDifficulty | null {
  return (
    difficultyLevels.find(({ id }) => {
      const { moveLimit, ...ranges } = matchstickLevelCombinations[id];
      return (
        features.moveLimit === moveLimit &&
        (Object.keys(ranges) as (keyof typeof ranges)[]).every((key) =>
          isInNumericRange(features[key], ranges[key]),
        )
      );
    })?.id ?? null
  );
}

export function assessMatchstickDifficulty(
  analysis: MatchstickDifficultyAnalysis,
): MatchstickDifficultyAssessment {
  if (analysis.status === "invalid") {
    return analysis;
  }
  const { features } = analysis;
  if (features.plainAnswer !== null) {
    return { status: "out-of-range", reason: "plain-answer", features };
  }
  if (features.readingGain < MINIMUM_READING_GAIN) {
    return { status: "out-of-range", reason: "little-reading-gain", features };
  }
  const difficulty = findLevel(features);
  return difficulty === null
    ? { status: "out-of-range", reason: "unlisted-combination", features }
    : { status: "classified", difficulty, features };
}

/** 左端と右端のどちらの字を計算で出すと数えても、同じレベルになるか。 */
export function isSteadyMatchstickLevel(
  features: MatchstickDifficultyFeatures,
): boolean {
  const { first, last } = features.calculationCountByEnd;
  const level = findLevel(features);
  return [first, last].every(
    (calculationCount) =>
      findLevel({ ...features, calculationCount }) === level,
  );
}
