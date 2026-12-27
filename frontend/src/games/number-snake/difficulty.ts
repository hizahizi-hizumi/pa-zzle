import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { NumberSnakeDifficultyAnalysis } from "@/games/number-snake/problem/difficulty-analysis";
import {
  type NumberSnakeGenerationConditions,
  numberSnakeBoardSizes,
} from "@/games/number-snake/problem/problem";

export type NumberSnakeDifficulty = DifficultyLevel;

export type NumberSnakeLevelCombination = {
  boardSize: NumericRange;
  cellReadingCount: NumericRange;
  /** 仮に置いて確かめた回数。すぐ行き詰まる仮置きと、先をたどる仮置きの合計。 */
  assumptionCount: NumericRange;
  lookaheadCount: NumericRange;
  /** 見つけにくい読みまで使っても、仮に置いた先をたどることになる回数。 */
  strongLookaheadCount: NumericRange;
  maximumHeldNumberCount: NumericRange;
  longestHiddenRunLength: NumericRange;
  entryRatio: NumericRange;
};

const unbounded: NumericRange = {
  minimum: Number.NEGATIVE_INFINITY,
  maximum: Number.POSITIVE_INFINITY,
};

const none: NumericRange = { minimum: 0, maximum: 0 };

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/**
 * 上のレベルへ、要る読みを1つずつ足す（数字の読み → マスの読み → すぐ行き詰まる仮置き → 先をたどる仮置き → それを何度も）。
 * 仮に置いて確かめる回数の下限も、上のレベルほど下げない。
 * L4 と L5 は、先をたどる回数と頭に置く数字の数の両方で分ける。回数だけでは、浅い先読みを3回するだけの問題が L5 に入る。
 * 上の2つのレベルは、見つけにくい読みまで使う人にも先をたどる所が残る盤面だけにする。
 * どのレベルの組み合わせも重ならない。境界は人間の実プレイで確かめる前の暫定値。
 */
export const numberSnakeLevelCombinations = {
  "1": {
    boardSize: between(5, 5),
    cellReadingCount: none,
    assumptionCount: none,
    lookaheadCount: none,
    strongLookaheadCount: none,
    maximumHeldNumberCount: none,
    longestHiddenRunLength: between(0, 3),
    // 上限は、始めの1回でほとんど決まる、書き写しに近い盤面を外す。下限は、始められる所が L2 より少ない盤面を外す。L2 の中央値 0.42 を目安にした暫定値。
    entryRatio: between(0.4, 0.75),
  },
  "2": {
    boardSize: between(5, 6),
    // マスの側から1回読むだけの、L1 とほとんど変わらない盤面を外す。
    cellReadingCount: atLeast(2),
    assumptionCount: none,
    lookaheadCount: none,
    strongLookaheadCount: none,
    maximumHeldNumberCount: none,
    longestHiddenRunLength: unbounded,
    entryRatio: between(0, 0.75),
  },
  "3": {
    boardSize: between(6, 7),
    cellReadingCount: unbounded,
    // 終わり際に1回だけ仮置きが要る、L2 とほとんど変わらない盤面を外す。
    assumptionCount: atLeast(2),
    lookaheadCount: none,
    strongLookaheadCount: none,
    maximumHeldNumberCount: none,
    longestHiddenRunLength: unbounded,
    entryRatio: unbounded,
  },
  "4": {
    boardSize: between(7, 8),
    cellReadingCount: unbounded,
    // 先を1回たどるだけの、L3 の典型より軽い盤面を外す。
    assumptionCount: atLeast(3),
    lookaheadCount: between(1, 2),
    // 軽い読みを使える人にも、先をたどる所が残る盤面にする。
    strongLookaheadCount: atLeast(1),
    maximumHeldNumberCount: between(2, 3),
    longestHiddenRunLength: unbounded,
    entryRatio: unbounded,
  },
  "5": {
    boardSize: between(8, 8),
    cellReadingCount: unbounded,
    // L4 より多くの所で仮に置いて確かめる盤面にする。L4 の中央値4回を目安にした暫定値。
    assumptionCount: atLeast(5),
    // 上限は、同じ手応えの繰り返しが長く続く盤面を外す。
    lookaheadCount: between(3, 6),
    strongLookaheadCount: atLeast(2),
    // 上限は、候補を書くメモが無くても頭の中で追える範囲に保つ。
    maximumHeldNumberCount: between(3, 6),
    longestHiddenRunLength: unbounded,
    entryRatio: unbounded,
  },
} as const satisfies Record<NumberSnakeDifficulty, NumberSnakeLevelCombination>;

export type NumberSnakeAssessedFeatures = Record<
  keyof NumberSnakeLevelCombination,
  number
>;

export type NumberSnakeDifficultyAssessment = DifficultyAssessment<{
  classified: { features: NumberSnakeAssessedFeatures };
  outOfRange:
    | {
        /** 端から番号の順に置くだけで解け、道を読む所が残らない。 */
        reason: "solvable-in-order";
      }
    | { reason: "unlisted-combination"; features: NumberSnakeAssessedFeatures };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  features: NumberSnakeAssessedFeatures,
  combination: NumberSnakeLevelCombination,
): boolean {
  return (
    Object.keys(combination) as (keyof NumberSnakeLevelCombination)[]
  ).every((key) => isInNumericRange(features[key], combination[key]));
}

export function assessNumberSnakeDifficulty(
  analysis: NumberSnakeDifficultyAnalysis,
): NumberSnakeDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  if (analysis.solvableInOrder) {
    return { status: "out-of-range", reason: "solvable-in-order" };
  }
  const { scale, reading } = analysis;
  const features: NumberSnakeAssessedFeatures = {
    boardSize: scale.size,
    cellReadingCount: reading.cellReadingCount,
    assumptionCount:
      reading.immediateContradictionCount + reading.lookaheadCount,
    lookaheadCount: reading.lookaheadCount,
    strongLookaheadCount: reading.strongLookaheadCount,
    maximumHeldNumberCount: reading.maximumHeldNumberCount,
    longestHiddenRunLength: scale.longestHiddenRunLength,
    entryRatio: reading.entryRatio,
  };
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, numberSnakeLevelCombinations[id]),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason: "unlisted-combination", features };
}

export type NumberSnakeHidingConditions = Omit<
  NumberSnakeGenerationConditions,
  "size"
>;

function combineHidingConditions(
  keepRatios: readonly NumberSnakeHidingConditions["keepRatio"][],
  hiddenRunLimits: readonly NumberSnakeHidingConditions["hiddenRunLimit"][],
): NumberSnakeHidingConditions[] {
  return keepRatios.flatMap((keepRatio) =>
    hiddenRunLimits.map((hiddenRunLimit) => ({ keepRatio, hiddenRunLimit })),
  );
}

/**
 * レベルごとの数字の隠し方。そのレベルの盤面が現れやすい領域を、1つの条件に張り付かないように並べる。
 *
 * 問題集は条件をこの並びの番号で持ち、番号から問題の identity を作る。並びか値を変えるときは、問題集を作り直す。
 */
export const numberSnakeHidingConditionsByDifficulty = {
  "1": combineHidingConditions([0.65, 0.6, 0.55, 0.5], [2, 3]),
  "2": combineHidingConditions([0.6, 0.55, 0.5, 0.45], [3, 5, null]),
  "3": combineHidingConditions([0.5, 0.45, 0.4, 0.35], [4, 6, null]),
  "4": combineHidingConditions([0.45, 0.4, 0.35, 0], [5, 8, null]),
  "5": combineHidingConditions([0.4, 0.35, 0], [5, 8, null]),
} as const satisfies Record<
  NumberSnakeDifficulty,
  readonly NumberSnakeHidingConditions[]
>;

/** 候補番号の順に、レベルの盤面の一辺を巡回し、一巡するごとに隠し方を次へ進める。 */
export function getNumberSnakeCandidateConditions(
  difficulty: NumberSnakeDifficulty,
  candidateNumber: number,
): NumberSnakeGenerationConditions & { hidingConditionIndex: number } {
  const { boardSize } = numberSnakeLevelCombinations[difficulty];
  const sizes = numberSnakeBoardSizes.filter((size) =>
    isInNumericRange(size, boardSize),
  );
  const hidingConditions = numberSnakeHidingConditionsByDifficulty[difficulty];
  const hidingConditionIndex =
    Math.floor(candidateNumber / sizes.length) % hidingConditions.length;
  const size = sizes[candidateNumber % sizes.length];
  const hidingCondition = hidingConditions[hidingConditionIndex];
  if (size === undefined || hidingCondition === undefined) {
    throw new RangeError(`Invalid candidate number: ${candidateNumber}`);
  }
  return { size, ...hidingCondition, hidingConditionIndex };
}
