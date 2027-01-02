import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  PegSolitaireDifficultyAnalysis,
  PegSolitaireDifficultyFeatures,
} from "@/games/peg-solitaire/problem/difficulty-analysis";

export type PegSolitaireDifficulty = DifficultyLevel;

/** 各特徴の数え方は `PegSolitaireDifficultyFeatures` を参照。 */
export type PegSolitaireLevelCombination = Record<
  "pegCount" | "readingDepth" | "heaviestReadPositionCount" | "trapCount",
  NumericRange
>;

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/**
 * 離れたペグを作らないように跳べば解ける → 目につく手が1回だけ間違いで、2手先で気づく → 3手先まで見比べて気づく →
 * 間違いが2回以上ある → 5、6手先まで読み、見比べる並びも増える、と上のレベルへ読む量を足す。
 * - ペグの数は許す範囲で、隣のレベルと重ねる。跳ぶ回数を決めるだけで、読む量は増やさない。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const pegSolitaireLevelCombinations = {
  "1": {
    pegCount: between(6, 8),
    readingDepth: between(0, 1),
    heaviestReadPositionCount: exactly(0),
    trapCount: exactly(0),
  },
  "2": {
    pegCount: between(7, 9),
    readingDepth: exactly(2),
    heaviestReadPositionCount: between(2, 6),
    trapCount: exactly(1),
  },
  "3": {
    pegCount: between(8, 10),
    readingDepth: exactly(3),
    heaviestReadPositionCount: between(7, 15),
    trapCount: exactly(1),
  },
  "4": {
    pegCount: between(9, 11),
    readingDepth: exactly(4),
    heaviestReadPositionCount: between(14, 30),
    trapCount: between(2, 4),
  },
  "5": {
    pegCount: between(9, 11),
    readingDepth: between(5, 6),
    heaviestReadPositionCount: between(28, 80),
    trapCount: between(2, 4),
  },
} as const satisfies Record<
  PegSolitaireDifficulty,
  PegSolitaireLevelCombination
>;

/** これより高い割合ででたらめに跳んでも1つになる問題は、考えなくても解けるので出さない。 */
const MAXIMUM_RANDOM_CLEAR_RATIO = 0.25;

export type PegSolitaireDifficultyAssessment = DifficultyAssessment<{
  classified: { features: PegSolitaireDifficultyFeatures };
  outOfRange: {
    reason: "unlisted-combination";
    features: PegSolitaireDifficultyFeatures;
  };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  features: PegSolitaireDifficultyFeatures,
  combination: PegSolitaireLevelCombination,
): boolean {
  const { readingDepth } = combination;
  return (
    (Object.keys(combination) as (keyof typeof combination)[]).every((key) =>
      isInNumericRange(features[key], combination[key]),
    ) &&
    // 離れたペグを気にせず、ペグを近づけるだけの人にも、同じ深さの読みを要る問題にする。
    isInNumericRange(features.gatherReadingDepth, readingDepth) &&
    features.shallowestOtherReadingDepth >= readingDepth.minimum &&
    features.randomClearRatio <= MAXIMUM_RANDOM_CLEAR_RATIO &&
    features.losingOpeningJumpCount > 0
  );
}

export function assessPegSolitaireDifficulty(
  analysis: PegSolitaireDifficultyAnalysis,
): PegSolitaireDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { features } = analysis;
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, pegSolitaireLevelCombinations[id]),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason: "unlisted-combination", features };
}
