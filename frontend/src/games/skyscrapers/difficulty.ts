import {
  type DifficultyAssessment,
  type DifficultyLevel,
  isInNumericRange,
  type NumericRange,
} from "@/games/difficulty";
import {
  analyzeSkyscrapersReading,
  SKYSCRAPERS_WEIGHT_LIMIT,
  type SkyscrapersReadingAnalysis,
  type SkyscrapersReadingFeatures,
} from "@/games/skyscrapers/problem/difficulty-analysis";
import type { ReadingStyle } from "@/games/skyscrapers/problem/generation/read-model";
import type { ClueNumbers } from "@/games/skyscrapers/problem/generation/reading-board";
import type { SkyscrapersBoardSize } from "@/games/skyscrapers/problem/problem";

export type SkyscrapersDifficulty = DifficultyLevel;

/** 特徴か分類の規則を変えたら上げ、問題集を作り直す。 */
export const SKYSCRAPERS_DIFFICULTY_MODEL_VERSION = "reading-v3";

type LevelStandard = {
  size: NumericRange<SkyscrapersBoardSize>;
  /** いちばん重い読みの重さ。レベル 1 では、消した高さを覚えずに解くときの重さ。 */
  weight: NumericRange;
  eliminationDepth: NumericRange;
  stallCount: NumericRange;
  heavyStallCount: NumericRange;
  crossCheckCount: NumericRange;
  entryRatio: NumericRange;
  lastClueOpenRatio: NumericRange;
};

const unbounded: NumericRange = {
  minimum: 0,
  maximum: Number.POSITIVE_INFINITY,
};
const none: NumericRange = { minimum: 0, maximum: 0 };

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function atMost(maximum: number): NumericRange {
  return { minimum: 0, maximum };
}

/**
 * レベルは、どこまで読めれば解けるか（`findReadingLevel`）で分ける。
 * 手詰まり・難所・突き合わせの回数と、入口・終盤の範囲はレベルを決めず、同じレベルの中の弱い問題と極端な問題を外す。
 */
export const skyscrapersLevelStandards = {
  "1": {
    size: { minimum: 4, maximum: 5 },
    weight: atMost(4),
    eliminationDepth: unbounded,
    stallCount: atLeast(2),
    heavyStallCount: unbounded,
    crossCheckCount: none,
    entryRatio: atMost(0.5),
    lastClueOpenRatio: atMost(0.5),
  },
  "2": {
    size: { minimum: 5, maximum: 6 },
    weight: { minimum: 4, maximum: 6 },
    eliminationDepth: { minimum: 1, maximum: 1 },
    stallCount: atLeast(4),
    heavyStallCount: unbounded,
    crossCheckCount: none,
    entryRatio: unbounded,
    lastClueOpenRatio: atMost(0.4),
  },
  "3": {
    size: { minimum: 6, maximum: 6 },
    weight: { minimum: 7, maximum: 12 },
    eliminationDepth: unbounded,
    stallCount: unbounded,
    heavyStallCount: atLeast(2),
    crossCheckCount: none,
    entryRatio: unbounded,
    lastClueOpenRatio: atMost(0.4),
  },
  "4": {
    size: { minimum: 6, maximum: 7 },
    weight: { minimum: 13, maximum: SKYSCRAPERS_WEIGHT_LIMIT },
    eliminationDepth: atLeast(2),
    stallCount: unbounded,
    heavyStallCount: atLeast(4),
    crossCheckCount: none,
    entryRatio: unbounded,
    lastClueOpenRatio: atMost(0.4),
  },
  "5": {
    size: { minimum: 7, maximum: 7 },
    weight: { minimum: 13, maximum: SKYSCRAPERS_WEIGHT_LIMIT },
    eliminationDepth: unbounded,
    stallCount: unbounded,
    heavyStallCount: atLeast(5),
    crossCheckCount: { minimum: 2, maximum: 6 },
    entryRatio: unbounded,
    lastClueOpenRatio: atMost(0.4),
  },
} as const satisfies Record<SkyscrapersDifficulty, LevelStandard>;

export type SkyscrapersOutOfRangeReason =
  | "too-easy"
  | "too-hard"
  /** 外の数字を使わずに、行・列の重複だけで埋まる終盤が長い。 */
  | "long-tail"
  /** 形の読みや見える数の範囲の読みを使うか、1本の並びをどう数えるかでレベルが変わる。 */
  | "reading-dependent"
  | "unlisted-combination";

export type SkyscrapersDifficultyAssessment = DifficultyAssessment<{
  classified: { features: SkyscrapersReadingFeatures };
  outOfRange: {
    reason: SkyscrapersOutOfRangeReason;
    features: SkyscrapersReadingFeatures;
  };
  unsupported: { reason: "requires-trial" };
  invalid: never;
}>;

function findReadingLevel({
  needsCrossCheck,
  memolessWeight,
  weight,
}: SkyscrapersReadingFeatures): SkyscrapersDifficulty | null {
  if (needsCrossCheck) {
    return "5";
  }
  if (memolessWeight !== null) {
    return "1";
  }
  return (
    (["2", "3", "4"] as const).find(
      (difficulty) =>
        weight <= skyscrapersLevelStandards[difficulty].weight.maximum,
    ) ?? null
  );
}

function findOutOfRangeReason(
  features: SkyscrapersReadingFeatures,
  difficulty: SkyscrapersDifficulty,
): SkyscrapersOutOfRangeReason | null {
  const standard: LevelStandard = skyscrapersLevelStandards[difficulty];
  const weight =
    difficulty === "1"
      ? (features.memolessWeight ?? features.weight)
      : features.weight;
  if (!isInNumericRange(weight, standard.weight)) {
    return "unlisted-combination";
  }
  if (
    difficulty === "1" &&
    !(
      isInNumericRange(features.stallCount, standard.stallCount) &&
      isInNumericRange(features.entryRatio, standard.entryRatio)
    )
  ) {
    return "too-easy";
  }
  if (
    !isInNumericRange(features.stallCount, standard.stallCount) ||
    !isInNumericRange(features.heavyStallCount, standard.heavyStallCount) ||
    (features.eliminationDepth !== null &&
      !isInNumericRange(
        features.eliminationDepth,
        standard.eliminationDepth,
      )) ||
    features.crossCheckCount < standard.crossCheckCount.minimum
  ) {
    return "unlisted-combination";
  }
  if (features.crossCheckCount > standard.crossCheckCount.maximum) {
    return "too-hard";
  }
  if (!isInNumericRange(features.size, standard.size)) {
    return "unlisted-combination";
  }
  return isInNumericRange(
    features.lastClueOpenRatio,
    standard.lastClueOpenRatio,
  )
    ? null
    : "long-tail";
}

function classify(
  analysis: SkyscrapersReadingAnalysis,
): SkyscrapersDifficultyAssessment {
  if (analysis.status === "unsupported") {
    return analysis;
  }
  const { features } = analysis;
  const difficulty = findReadingLevel(features);
  if (difficulty === null) {
    return { status: "out-of-range", reason: "too-hard", features };
  }
  const reason = findOutOfRangeReason(features, difficulty);
  return reason === null
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason, features };
}

const countingStyles: readonly ReadingStyle[] = [
  "both-sides",
  "one-side",
  "clued-only",
];

/**
 * 見える数の範囲まで読むと、レベルが変わるか。
 * 手詰まりや難所の回数が減るだけでは、レベルが変わったとみなさない。
 */
function changesLevelWithVisibleRange(
  clues: ClueNumbers,
  difficulty: SkyscrapersDifficulty,
): boolean {
  const analysis = analyzeSkyscrapersReading(clues, "patterns-and-range");
  return (
    analysis.status !== "analyzed" ||
    findReadingLevel(analysis.features) !== difficulty
  );
}

/**
 * レベルと特徴は、`patterns` の読み方で決める。
 * 並びを数え上げるだけの人にも、見える数の範囲まで読む人にも同じレベルになる問題だけを、分類済みにする。
 */
export function assessSkyscrapersDifficulty(
  clues: ClueNumbers,
): SkyscrapersDifficultyAssessment {
  const assessment = classify(analyzeSkyscrapersReading(clues, "patterns"));
  if (assessment.status !== "classified") {
    return assessment;
  }
  const { difficulty, features } = assessment;
  const dependsOnStyle = countingStyles.some((style) => {
    const alternative = classify(analyzeSkyscrapersReading(clues, style));
    return (
      alternative.status !== "classified" ||
      alternative.difficulty !== difficulty
    );
  });
  return dependsOnStyle || changesLevelWithVisibleRange(clues, difficulty)
    ? { status: "out-of-range", reason: "reading-dependent", features }
    : assessment;
}

export const _private = { classify };
