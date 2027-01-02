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
import {
  type FewestReadingOptions,
  solvesNumberPyramidWithFewerReadings,
} from "@/games/number-pyramid/problem/generation/fewest-readings";
import type {
  NumberPyramidReadingLimits,
  NumberPyramidReadingScope,
} from "@/games/number-pyramid/problem/generation/read-model";
import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import type { NumberPyramidBaseSize } from "@/games/number-pyramid/problem/problem";
import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

export type NumberPyramidDifficulty = DifficultyLevel;

/** 特徴か分類の規則を変えたら上げ、問題集を作り直す。 */
export const NUMBER_PYRAMID_DIFFICULTY_MODEL_VERSION = "reading-v5";

type LevelStandard = {
  baseSize: NumericRange<NumberPyramidBaseSize>;
  scopes: readonly NumberPyramidReadingScope[];
  readingCount: NumericRange;
  /** この範囲の読みだけでは、並べた組の行を残しても、`readingCount` の下限の回数では解けない。 */
  insufficientScope?: NumberPyramidReadingScope;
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
    insufficientScope: "three-rows",
    maximumRoundCount: unbounded,
    sumCount: limitSumsByReading,
  },
  "4": {
    baseSize: { minimum: 6, maximum: 6 },
    scopes: ["four-rows", "all-rows"],
    readingCount: atLeast(3),
    insufficientScope: "three-rows",
    maximumRoundCount: unbounded,
    sumCount: limitSumsByReading,
  },
  "5": {
    baseSize: { minimum: 5, maximum: 6 },
    scopes: ["two-numbers"],
    readingCount: atLeast(3),
    insufficientScope: "all-rows",
    maximumRoundCount: unbounded,
    sumCount: limitSumsByReading,
  },
} as const satisfies Record<NumberPyramidDifficulty, LevelStandard>;

/** 読みと読みの間で、続けて足し引きする数の上限。 */
const LONGEST_SUM_RUN = 3;
const THREE_DIGIT_CELL_LIMIT = 1;
/** 1回の読みで、途中で捨てる組も含めて当てはめる数の上限。 */
const TRIED_COUNT_LIMIT = 100;

export type NumberPyramidOutOfRangeReason =
  /** 足し引きだけで解ける。 */
  | "too-easy"
  | "calculation-heavy"
  | "three-digit-cells"
  /** 1回の読みで当てはめる数が多く、総当たりに近い。 */
  | "too-many-tries"
  /** 空きが下の段のマスの数と同じ問題は、空きの置き方が3通りしか無い。 */
  | "repeated-layout"
  /** 人によって違う読み方（`alternativeLimits` と `limitsByPatience`）でレベルが変わる。 */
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

/** 並べる通り数と、絞り直しの回数の上限。 */
const patienceLevels: readonly Partial<NumberPyramidReadingLimits>[] = [
  {},
  { listingCount: 8, roundCount: 3 },
  { listingCount: 20, roundCount: 6 },
];

const alternativePatience: readonly Partial<NumberPyramidReadingLimits>[] = [
  ...patienceLevels,
  { remembersCandidates: false },
];

/** 1マスだけ残る計算を読みの1つと感じるか、並べた組の隣どうしの和を別の1回の読みと感じるか。 */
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

const limitsByPatience = patienceLevels.map((patience) => ({
  ...numberPyramidReadingLimits,
  ...patience,
}));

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
  if (features.threeDigitCellCount > THREE_DIGIT_CELL_LIMIT) {
    return "three-digit-cells";
  }
  return features.maximumTriedCount > TRIED_COUNT_LIMIT
    ? "too-many-tries"
    : null;
}

function keepsLevel(
  clues: NumberPyramidBoard,
  limits: NumberPyramidReadingLimits,
  difficulty: NumberPyramidDifficulty,
): boolean {
  const analysis = analyzeNumberPyramidReading(clues, limits);
  if (analysis.status === "unsupported") {
    return false;
  }
  const { features } = analysis;
  const readingCounts = limits.calculatesSubstitutions
    ? [features.readingCount]
    : [
        features.readingCount,
        features.readingCount + features.substitutionCount,
      ];
  return readingCounts.every(
    (readingCount) =>
      findNumberPyramidReadingLevel({ ...features, readingCount }) ===
      difficulty,
  );
}

/** 広い範囲の読みを使い、並べた組の行を残して別の数で消しても、レベルの読みの回数を下回らないか。 */
export function needsNumberPyramidLevelReadings(
  clues: NumberPyramidBoard,
  difficulty: NumberPyramidDifficulty,
  { worksOnRows }: Pick<FewestReadingOptions, "worksOnRows">,
): boolean {
  const { readingCount, scopes }: LevelStandard =
    numberPyramidLevelStandards[difficulty];
  return !solvesNumberPyramidWithFewerReadings(clues, readingCount.minimum, {
    limitsByPatience,
    widestScope: "two-numbers",
    listsTwoNumbers: scopes.includes("two-numbers"),
    worksOnRows,
  });
}

/** 並べた組の行を残しても、レベルの読みの範囲より狭い範囲だけでは、レベルの回数で解けないか。 */
function needsLevelScope(
  clues: NumberPyramidBoard,
  difficulty: NumberPyramidDifficulty,
): boolean {
  const { readingCount, insufficientScope }: LevelStandard =
    numberPyramidLevelStandards[difficulty];
  return (
    insufficientScope === undefined ||
    !solvesNumberPyramidWithFewerReadings(clues, readingCount.minimum + 1, {
      limitsByPatience,
      widestScope: insufficientScope,
      listsTwoNumbers: false,
      worksOnRows: true,
    })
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
    (needsNumberPyramidLevelReadings(clues, difficulty, {
      worksOnRows: true,
    }) &&
    needsLevelScope(clues, difficulty) &&
    alternativeLimits.every((limits) => keepsLevel(clues, limits, difficulty))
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
