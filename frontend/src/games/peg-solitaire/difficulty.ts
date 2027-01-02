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
  | "pegCount"
  | "readingDepth"
  | "heaviestReadPositionCount"
  | "trapCount"
  | "shallowReaderClearRatio"
  | "explainedLossRatio",
  NumericRange
>;

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/** 割合を問わない。 */
const anyRatio = between(0, 1);
/** 間違いの手のほとんどで、必ず残るペグを3つまでの組で言える。間違えた理由が、後から分かる問題にする。 */
const mostlyExplained = between(0.75, 1);

/**
 * 離れたペグを作らないように跳ぶか、2手先を見れば解ける → 3手先まで見比べて気づく → 4手先まで見比べる → 間違いが新しく混ざる所が
 * 2回以上あり、5、6手先まで読む → 3回以上あり、7手先より深く読み、読みの浅い人はどんな見方でもほとんど解けない、と上のレベルへ
 * 読む量を足す。
 * - ペグの数は許す範囲で、隣のレベルと重ねる。跳ぶ回数を決めるだけで、読む量は増やさない。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const pegSolitaireLevelCombinations = {
  "1": {
    pegCount: between(6, 9),
    readingDepth: between(0, 2),
    heaviestReadPositionCount: between(0, 6),
    trapCount: between(0, 1),
    shallowReaderClearRatio: anyRatio,
    explainedLossRatio: anyRatio,
  },
  "2": {
    pegCount: between(8, 10),
    readingDepth: exactly(3),
    heaviestReadPositionCount: between(7, 15),
    trapCount: between(1, 2),
    shallowReaderClearRatio: anyRatio,
    explainedLossRatio: anyRatio,
  },
  "3": {
    pegCount: between(9, 11),
    readingDepth: exactly(4),
    heaviestReadPositionCount: between(14, 30),
    trapCount: between(1, 3),
    shallowReaderClearRatio: anyRatio,
    explainedLossRatio: anyRatio,
  },
  "4": {
    pegCount: between(9, 11),
    readingDepth: between(5, 6),
    heaviestReadPositionCount: between(28, 80),
    trapCount: between(2, 4),
    shallowReaderClearRatio: anyRatio,
    explainedLossRatio: mostlyExplained,
  },
  "5": {
    pegCount: between(10, 13),
    readingDepth: between(7, 9),
    heaviestReadPositionCount: between(90, 500),
    trapCount: between(3, 6),
    shallowReaderClearRatio: between(0, 0.1),
    explainedLossRatio: mostlyExplained,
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
