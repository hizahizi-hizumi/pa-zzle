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

/**
 * 境目は、人が遊んで確かめる前の暫定値。計算する式の数は 0.5 きざみなので、`calculationCount` の範囲は隣とすき間なく続くか重なる。
 * `unfilteredCalculationCount` の範囲は、位で絞ることに気づかない人にも、問題が隣のレベルの真ん中より重く（軽く）ならないように置く。
 * 式の長さはどのレベルでも同じ範囲を許す。長くしても計算が増えるだけで、一緒に変わる字は増えない。
 * 記号が変わるかどうかでは分けない。分けると、レベルを見ただけで記号が変わると分かる。
 */
export const matchstickLevelCombinations = {
  "1": {
    // 1本だけ動かす問題は、式を長くしても、読める式を順に試すだけで解ける。
    moveLimit: 1,
    changedCharacterCount: { minimum: 1, maximum: 2 },
    calculationCount: { minimum: 2, maximum: 5.5 },
    unfilteredCalculationCount: { minimum: 2, maximum: 12.5 },
  },
  "2": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 2, maximum: 2 },
    calculationCount: { minimum: 5, maximum: 9.5 },
    unfilteredCalculationCount: { minimum: 5, maximum: 24.5 },
  },
  "3": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 2, maximum: 3 },
    calculationCount: { minimum: 10, maximum: 17.5 },
    unfilteredCalculationCount: { minimum: 20, maximum: 54.5 },
  },
  "4": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 3, maximum: 4 },
    // 3つの字が変わる問題は、ここから上のほとんどで、けた数を見ても記号が変わるかが決まらない。
    calculationCount: { minimum: 18, maximum: 27.5 },
    unfilteredCalculationCount: { minimum: 35, maximum: 84.5 },
  },
  "5": {
    moveLimit: 2,
    changedCharacterCount: { minimum: 3, maximum: 4 },
    calculationCount: { minimum: 28, maximum: 59.5 },
    unfilteredCalculationCount: { minimum: 65, maximum: 199.5 },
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
