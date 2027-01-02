import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  TsumeReversiDifficultyAnalysis,
  TsumeReversiDifficultyFeatures,
} from "@/games/tsume-reversi/problem/difficulty-analysis";

export type TsumeReversiDifficulty = DifficultyLevel;

/** 各特徴の数え方は `TsumeReversiDifficultyFeatures` を参照。`readingDepth` は、1つの読み方での読みの長さ。 */
export type TsumeReversiLevelCombination = Record<
  | "emptyCellCount"
  | "blackTurnCount"
  | "firstMoveCount"
  | "readingDepth"
  | "forcedReplyCount"
  | "answerSplitCount"
  | "randomClearRate"
  | "mostFlipsClearRate",
  NumericRange
>;

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function atMost(maximum: number): NumericRange {
  return { minimum: 0, maximum };
}

/**
 * 上のレベルへ、よさそうに見える手が当てにならなくなり、読む長さと白の打ち返しが増えていく。白に打つ所を与えない → 多く返す手が
 * 外れる → 白の打つ所を減らす手も外れ、次の自分の手まで読む → 必ず打ち返され、その先まで読む → 打ち返しで次の正しい手が変わる。
 * - レベル1と2は `mostFlipsClearRate` と手数・置ける所で、2から5は `readingDepth` で分かれる。1と2は重なる所があり、
 *   両方に当たる問題は1にする。
 * - 手数と空きの数は許す範囲で、隣のレベルと重ねる。3から5は同じ範囲にする。
 * - `randomClearRate` の上限で、各レベルの弱い問題を外す。2から上は、1つ下のレベルの中央値より低くして、下のレベルの並の問題より
 *   当てずっぽうで解けやすい問題を入れない。1は、どこに打ってもほぼ解ける問題を外す。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const tsumeReversiLevelCombinations = {
  "1": {
    emptyCellCount: between(3, 6),
    blackTurnCount: between(2, 3),
    firstMoveCount: atLeast(2),
    readingDepth: exactly(1),
    forcedReplyCount: exactly(0),
    answerSplitCount: atLeast(0),
    randomClearRate: atMost(0.8),
    mostFlipsClearRate: atMost(1),
  },
  "2": {
    emptyCellCount: between(4, 8),
    blackTurnCount: between(3, 5),
    firstMoveCount: atLeast(3),
    readingDepth: exactly(1),
    forcedReplyCount: between(0, 1),
    answerSplitCount: atLeast(0),
    randomClearRate: atMost(0.25),
    mostFlipsClearRate: exactly(0),
  },
  "3": {
    emptyCellCount: between(6, 10),
    blackTurnCount: between(4, 7),
    firstMoveCount: atLeast(3),
    readingDepth: exactly(2),
    forcedReplyCount: atLeast(0),
    answerSplitCount: atLeast(0),
    randomClearRate: atMost(0.05),
    mostFlipsClearRate: exactly(0),
  },
  "4": {
    emptyCellCount: between(6, 10),
    blackTurnCount: between(4, 7),
    firstMoveCount: atLeast(3),
    readingDepth: exactly(3),
    forcedReplyCount: atLeast(1),
    answerSplitCount: atLeast(0),
    randomClearRate: atMost(0.0125),
    mostFlipsClearRate: exactly(0),
  },
  "5": {
    emptyCellCount: between(6, 10),
    blackTurnCount: between(4, 7),
    firstMoveCount: atLeast(3),
    readingDepth: between(4, 5),
    forcedReplyCount: atLeast(1),
    answerSplitCount: atLeast(1),
    randomClearRate: atMost(0.004),
    mostFlipsClearRate: exactly(0),
  },
} as const satisfies Record<
  TsumeReversiDifficulty,
  TsumeReversiLevelCombination
>;

export type TsumeReversiDifficultyAssessment = DifficultyAssessment<{
  classified: { features: TsumeReversiDifficultyFeatures };
  outOfRange: {
    /** `no-wrong-move` は、正しい手だけを打ち続けるかぎり、どの場面にもはずれの手が無い。 */
    reason: "no-wrong-move" | "unlisted-combination";
    features: TsumeReversiDifficultyFeatures;
  };
  /** 読み方によって、別のレベルになる。 */
  unsupported: { features: TsumeReversiDifficultyFeatures };
  invalid: NoAssessmentDetail;
}>;

const combinationKeys = Object.keys(
  tsumeReversiLevelCombinations["1"],
) as (keyof TsumeReversiLevelCombination)[];

/** 隣のレベルと範囲が重なる所は、下のレベルにする。 */
function findLevel(
  features: TsumeReversiDifficultyFeatures,
  readingDepth: number,
): TsumeReversiDifficulty | undefined {
  const values = { ...features, readingDepth };
  return difficultyLevels.find(({ id }) =>
    combinationKeys.every((key) =>
      isInNumericRange(values[key], tsumeReversiLevelCombinations[id][key]),
    ),
  )?.id;
}

export function assessTsumeReversiDifficulty(
  analysis: TsumeReversiDifficultyAnalysis,
): TsumeReversiDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { features } = analysis;
  if (features.randomClearRate === 1) {
    return { status: "out-of-range", reason: "no-wrong-move", features };
  }
  const { standard, ...otherDepths } = features.readingDepths;
  const difficulty = findLevel(features, standard);
  if (difficulty === undefined) {
    return { status: "out-of-range", reason: "unlisted-combination", features };
  }
  return Object.values(otherDepths).every(
    (readingDepth) => findLevel(features, readingDepth) === difficulty,
  )
    ? { status: "classified", difficulty, features }
    : { status: "unsupported", features };
}
