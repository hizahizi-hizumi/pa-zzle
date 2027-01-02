import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NumericRange,
} from "@/games/difficulty";
import {
  analyzeNumberPyramidReading,
  type NumberPyramidReadingFeatures,
  numberPyramidReadingLimits,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import type {
  NumberPyramidReadingLimits,
  NumberPyramidReadingScope,
} from "@/games/number-pyramid/problem/generation/read-model";
import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import type { NumberPyramidBaseSize } from "@/games/number-pyramid/problem/problem";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

export type NumberPyramidDifficulty = DifficultyLevel;

/** 特徴か分類の規則を変えたら上げ、問題集を作り直す。 */
export const NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION = "reading-v2";

type LevelStandard = {
  baseSize: NumericRange<NumberPyramidBaseSize>;
  scopes: readonly NumberPyramidReadingScope[];
  readingCount: NumericRange;
  maximumRoundCount: NumericRange;
  /** 足し引きの合計。計算ばかりの問題を外す。 */
  sumCount: (readingCount: number) => NumericRange;
};

const unbounded: NumericRange = {
  minimum: 0,
  maximum: Number.POSITIVE_INFINITY,
};

function atMost(maximum: number): NumericRange {
  return { minimum: 0, maximum };
}

function exactly(count: number): NumericRange {
  return { minimum: count, maximum: count };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

/** 読み1回ごとに3個と、もう1個まで。 */
function limitSumsByReading(readingCount: number): NumericRange {
  return atMost(readingCount * 3 + 1);
}

/** 隣のレベルへ上がると、要る読みの範囲か、読みの回数のどちらかが強まる。どちらも弱まらない。 */
export const numberPyramidLevelStandards = {
  "1": {
    baseSize: { minimum: 4, maximum: 5 },
    scopes: ["pairs", "three-rows"],
    readingCount: exactly(1),
    maximumRoundCount: atMost(2),
    sumCount: () => atMost(5),
  },
  "2": {
    baseSize: { minimum: 4, maximum: 5 },
    scopes: ["pairs", "three-rows"],
    readingCount: exactly(2),
    maximumRoundCount: atMost(2),
    sumCount: limitSumsByReading,
  },
  "3": {
    baseSize: { minimum: 5, maximum: 5 },
    scopes: ["four-rows", "all-rows"],
    readingCount: exactly(2),
    maximumRoundCount: unbounded,
    sumCount: limitSumsByReading,
  },
  "4": {
    baseSize: { minimum: 5, maximum: 6 },
    scopes: ["four-rows", "all-rows"],
    readingCount: atLeast(3),
    maximumRoundCount: unbounded,
    sumCount: limitSumsByReading,
  },
  "5": {
    baseSize: { minimum: 5, maximum: 6 },
    scopes: ["two-numbers"],
    readingCount: atLeast(3),
    maximumRoundCount: unbounded,
    sumCount: limitSumsByReading,
  },
} as const satisfies Record<NumberPyramidDifficulty, LevelStandard>;

/** 読みと読みの間で、続けて足し引きする数の上限。 */
const LONGEST_SUM_RUN = 3;
const THREE_DIGIT_CELL_LIMIT = 1;

export type NumberPyramidOutOfRangeReason =
  /** 足し引きだけで解ける。 */
  | "too-easy"
  | "calculation-heavy"
  | "three-digit-cells"
  /** 空きが下の段のマスの数と同じ問題は、空きの置き方が3通りしか無い。 */
  | "repeated-layout"
  /** 人によって違う読み方（`alternativeLimits`）でレベルが変わる。 */
  | "reading-dependent"
  | "unlisted-combination";

export type NumberPyramidDifficultyAssessment = DifficultyAssessment<{
  classified: { features: NumberPyramidReadingFeatures };
  outOfRange: {
    reason: NumberPyramidOutOfRangeReason;
    features: NumberPyramidReadingFeatures;
  };
  unsupported: { reason: "requires-trial" };
  invalid: { reason: "no-answer" | "multiple-answers" };
}>;

/** 並べる通り数・絞り直しの回数の上限と、絞った候補を覚えておくか。 */
const alternativePatience: readonly Partial<NumberPyramidReadingLimits>[] = [
  {},
  { listingCount: 8, roundCount: 3 },
  { listingCount: 20, roundCount: 6 },
  { remembersCandidates: false },
];

/** 1マスだけ残る計算と、並べた組の隣どうしの和を、別の1回の読みと感じるか。 */
const alternativeCountings: readonly Partial<NumberPyramidReadingLimits>[] = [
  {},
  { calculatesSubstitutions: false },
  { readsNeighborSums: false },
  { calculatesSubstitutions: false, readsNeighborSums: false },
];

/** 人によって違う読み方の、全部の組み合わせ。どれで解いても同じレベルになる問題だけを、分類済みにする。 */
const alternativeLimits: readonly NumberPyramidReadingLimits[] =
  alternativeCountings
    .flatMap((counting) =>
      alternativePatience.map((patience) => ({
        ...numberPyramidReadingLimits,
        ...counting,
        ...patience,
      })),
    )
    // 先頭は、分類そのものに使った読み方。
    .slice(1);

/** 採る条件を見ずに、読みの範囲と回数だけで決まるレベル。 */
export function findNumberPyramidReadingLevel({
  scope,
  readingCount,
  maximumRoundCount,
}: NumberPyramidReadingFeatures): NumberPyramidDifficulty | null {
  const level = difficultyLevels.find(({ id }) => {
    const standard: LevelStandard = numberPyramidLevelStandards[id];
    return (
      standard.scopes.includes(scope) &&
      isInNumericRange(readingCount, standard.readingCount) &&
      isInNumericRange(maximumRoundCount, standard.maximumRoundCount)
    );
  });
  return level?.id ?? null;
}

function findOutOfRangeReason(
  features: NumberPyramidReadingFeatures,
  difficulty: NumberPyramidDifficulty,
): NumberPyramidOutOfRangeReason | null {
  const standard: LevelStandard = numberPyramidLevelStandards[difficulty];
  if (!isInNumericRange(features.baseSize, standard.baseSize)) {
    return "unlisted-combination";
  }
  if (features.emptyCellCount <= features.baseSize) {
    return "repeated-layout";
  }
  if (
    features.longestSumRun > LONGEST_SUM_RUN ||
    !isInNumericRange(
      features.sumCount,
      standard.sumCount(features.readingCount),
    )
  ) {
    return "calculation-heavy";
  }
  return features.threeDigitCellCount > THREE_DIGIT_CELL_LIMIT
    ? "three-digit-cells"
    : null;
}

function keepsLevel(
  clues: NumberPyramidBoard,
  limits: NumberPyramidReadingLimits,
  difficulty: NumberPyramidDifficulty,
): boolean {
  const analysis = analyzeNumberPyramidReading(clues, limits);
  return (
    analysis.status === "analyzed" &&
    findNumberPyramidReadingLevel(analysis.features) === difficulty
  );
}

/** 答えが1つだけと分かっている問題を分類する。 */
export function classifyNumberPyramidReading(
  clues: NumberPyramidBoard,
): Exclude<NumberPyramidDifficultyAssessment, { status: "invalid" }> {
  const analysis = analyzeNumberPyramidReading(clues);
  if (analysis.status === "unsupported") {
    return analysis;
  }
  const { features } = analysis;
  const difficulty = findNumberPyramidReadingLevel(features);
  if (difficulty === null) {
    return {
      status: "out-of-range",
      reason: features.readingCount === 0 ? "too-easy" : "unlisted-combination",
      features,
    };
  }
  const reason =
    findOutOfRangeReason(features, difficulty) ??
    (alternativeLimits.every((limits) => keepsLevel(clues, limits, difficulty))
      ? null
      : "reading-dependent");
  return reason === null
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason, features };
}

export function assessNumberPyramidDifficulty(
  clues: NumberPyramidBoard,
): NumberPyramidDifficultyAssessment {
  const answers = listNumberPyramidAnswers(clues, 2);
  return answers.length === 1
    ? classifyNumberPyramidReading(clues)
    : {
        status: "invalid",
        reason: answers.length === 0 ? "no-answer" : "multiple-answers",
      };
}
