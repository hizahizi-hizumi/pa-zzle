import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  PearlLoopDifficultyAnalysis,
  PearlLoopReadingFeatures,
} from "@/games/pearl-loop/problem/difficulty-analysis";
import { MAXIMUM_REASONED_DEPTH } from "@/games/pearl-loop/problem/reasoned-depth";

export type PearlLoopDifficulty = DifficultyLevel;

/**
 * 分類に使う特徴。意味は `PearlLoopReadingFeatures`。
 * `pairNeed` は、慣れた人の読みから真珠の見比べを除いたときに、決まらずに残る糸が増える割合。
 */
export type PearlLoopAssessedFeatures = Pick<
  PearlLoopReadingFeatures,
  | "basicRemainder"
  | "loopRemainder"
  | "pairRemainder"
  | "noviceRemainder"
  | "expertRemainder"
  | "loopOnlyDepth"
  | "noviceDepth"
  | "expertDepth"
  | "loopBlindDepth"
  | "headDepth"
  | "headStageCount"
  | "stageCount"
  | "luckyGuessRatio"
  | "entryRatio"
> & { pairNeed: number };

export type PearlLoopLevelCombination = Record<
  keyof PearlLoopAssessedFeatures,
  NumericRange
>;

const unbounded: NumericRange = {
  minimum: Number.NEGATIVE_INFINITY,
  maximum: Number.POSITIVE_INFINITY,
};

const none: NumericRange = { minimum: 0, maximum: 0 };

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function atMost(maximum: number): NumericRange {
  return { minimum: Number.NEGATIVE_INFINITY, maximum };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

/** その読みが要るとみなす、除いたときに残る糸の割合。割合は小数第3位までなので、要らない側の上限は 0.001 小さい。 */
const needed = atLeast(0.2);
const notNeeded = between(0, 0.199);

/** 基準表が見ない特徴。レベルごとに、見る特徴だけを上書きする。 */
const unrestricted: PearlLoopLevelCombination = {
  basicRemainder: unbounded,
  loopRemainder: unbounded,
  pairRemainder: unbounded,
  noviceRemainder: unbounded,
  expertRemainder: unbounded,
  loopOnlyDepth: unbounded,
  noviceDepth: unbounded,
  expertDepth: unbounded,
  loopBlindDepth: unbounded,
  headDepth: unbounded,
  headStageCount: unbounded,
  stageCount: unbounded,
  luckyGuessRatio: unbounded,
  entryRatio: unbounded,
  pairNeed: unbounded,
};

/**
 * 上のレベルほど、新しい種類の読みを1つずつ足す。
 * - 1: 真珠1つずつの読み。輪を早く閉じない読みは、少しだけ要ってよい。
 * - 2: 真珠どうしの見比べ。
 * - 3: 見比べに加えて、離れた糸の輪。
 * - 4: 「ほかの真珠が通れなくなる」を2手先まで読む。
 * - 5: 輪が小さく閉じることも合わせて、3〜4手先まで何度か読む。慣れた人にも2手先が2回は要る。
 *
 * 真珠の見比べは、2 から上のどのレベルでも要る。盤の広さは見ない。どの組み合わせも重ならない。
 * 境界は、人間の実プレイで確かめる前の暫定値。
 */
export const pearlLoopLevelCombinations = {
  "1": {
    ...unrestricted,
    basicRemainder: atMost(0.25),
    loopRemainder: none,
    noviceRemainder: none,
    entryRatio: between(0.3, 0.65),
  },
  "2": {
    ...unrestricted,
    loopRemainder: needed,
    pairRemainder: notNeeded,
    noviceRemainder: none,
    loopOnlyDepth: atMost(2),
    entryRatio: atMost(0.45),
    pairNeed: atLeast(0.2),
  },
  "3": {
    ...unrestricted,
    loopRemainder: needed,
    pairRemainder: needed,
    noviceRemainder: none,
    loopOnlyDepth: atMost(2),
    entryRatio: atMost(0.4),
    pairNeed: atLeast(0.2),
  },
  "4": {
    ...unrestricted,
    noviceRemainder: needed,
    expertRemainder: needed,
    noviceDepth: exactly(2),
    expertDepth: exactly(2),
    loopBlindDepth: exactly(2),
    entryRatio: atMost(0.4),
    pairNeed: atLeast(0.1),
    luckyGuessRatio: atMost(0.5),
  },
  "5": {
    ...unrestricted,
    noviceRemainder: needed,
    expertRemainder: needed,
    noviceDepth: between(3, MAXIMUM_REASONED_DEPTH),
    headDepth: atLeast(2),
    headStageCount: atLeast(2),
    stageCount: atMost(5),
    entryRatio: atMost(0.36),
    pairNeed: atLeast(0.1),
    luckyGuessRatio: atMost(0.15),
  },
} as const satisfies Record<PearlLoopDifficulty, PearlLoopLevelCombination>;

export type PearlLoopDifficultyAssessment = DifficultyAssessment<{
  classified: { features: PearlLoopAssessedFeatures };
  outOfRange:
    | { reason: "requires-trial" }
    | { reason: "unlisted-combination"; features: PearlLoopAssessedFeatures };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  features: PearlLoopAssessedFeatures,
  combination: PearlLoopLevelCombination,
): boolean {
  return (
    Object.keys(combination) as (keyof PearlLoopLevelCombination)[]
  ).every((key) => isInNumericRange(features[key], combination[key]));
}

export function assessPearlLoopDifficulty(
  analysis: PearlLoopDifficultyAnalysis,
): PearlLoopDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { reading } = analysis;
  if (reading.noviceDepth > MAXIMUM_REASONED_DEPTH) {
    return { status: "out-of-range", reason: "requires-trial" };
  }
  const features: PearlLoopAssessedFeatures = {
    ...reading,
    pairNeed:
      Math.round(
        (reading.expertWithoutPairRemainder - reading.expertRemainder) * 1000,
      ) / 1000,
  };
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, pearlLoopLevelCombinations[id]),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason: "unlisted-combination", features };
}
