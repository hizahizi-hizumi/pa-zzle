import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import {
  getTentsReadingDepth,
  type TentsDifficultyAnalysis,
} from "@/games/tents/problem/difficulty-analysis";
import type { TentsReading } from "@/games/tents/problem/generation/human-solver";

export type TentsDifficulty = DifficultyLevel;

/** 各特徴の数え方は `TentsReadingFeatures` を参照。 */
export type TentsLevelCombination = {
  boardSize: NumericRange;
  deepestReadingDepth: NumericRange;
  stallCount: NumericRange;
  pairingStallCount: NumericRange;
  combiningStallCount: NumericRange;
  matchedTentCount: NumericRange;
  entryRatio: NumericRange;
};

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function readingsFrom(
  shallowest: TentsReading,
  deepest: TentsReading = shallowest,
): NumericRange {
  return between(
    getTentsReadingDepth(shallowest),
    getTentsReadingDepth(deepest),
  );
}

/**
 * 上のレベルへ、1度に合わせて考える範囲を、1本の木 → 近くの木と1行 → 1行の数字と木 → 続く行 → 並べ方や先読みとの合わせ技と広げる。
 * - レベルはいちばん深い読みで分ける。読みを足しても決まったマスは取り消されないので、当てる順では変わらない。
 * - 手詰まりの回数と、1度に合わせるテントの数の範囲は、軽すぎる盤面と長すぎる盤面を除くためだけに使う。
 * - 盤面の一辺は隣のレベルと重ねる。
 * どのレベルの組み合わせも重ならない。境界は人間の実プレイで確かめる前の暫定値。
 */
export const tentsLevelCombinations = {
  "1": {
    boardSize: between(6, 7),
    deepestReadingDepth: readingsFrom("pairing"),
    stallCount: between(1, 2),
    pairingStallCount: atLeast(1),
    combiningStallCount: atLeast(0),
    matchedTentCount: between(0, 1),
    entryRatio: between(0.25, 0.6),
  },
  "2": {
    boardSize: between(7, 8),
    deepestReadingDepth: readingsFrom("next-step"),
    stallCount: between(2, 4),
    pairingStallCount: atLeast(1),
    combiningStallCount: atLeast(0),
    matchedTentCount: between(1, 2),
    entryRatio: between(0.15, 0.5),
  },
  "3": {
    boardSize: between(8, 9),
    deepestReadingDepth: readingsFrom("line-count"),
    stallCount: between(3, 6),
    pairingStallCount: atLeast(2),
    combiningStallCount: atLeast(1),
    matchedTentCount: between(2, 3),
    entryRatio: between(0.1, 0.4),
  },
  "4": {
    boardSize: between(9, 10),
    deepestReadingDepth: readingsFrom("adjacent-line-count", "wide-band-count"),
    stallCount: between(4, 9),
    pairingStallCount: atLeast(2),
    combiningStallCount: atLeast(2),
    matchedTentCount: between(3, 5),
    entryRatio: between(0, 0.3),
  },
  "5": {
    boardSize: between(10, 10),
    deepestReadingDepth: readingsFrom("adjacent-line-arrangement", "two-step"),
    stallCount: between(6, 13),
    pairingStallCount: atLeast(3),
    combiningStallCount: atLeast(3),
    matchedTentCount: between(4, 8),
    entryRatio: between(0, 0.3),
  },
} as const satisfies Record<TentsDifficulty, TentsLevelCombination>;

export type TentsAssessedFeatures = Record<keyof TentsLevelCombination, number>;

export type TentsDifficultyAssessment = DifficultyAssessment<{
  classified: { features: TentsAssessedFeatures };
  outOfRange:
    | { reason: "requires-trial" }
    | { reason: "unlisted-combination"; features: TentsAssessedFeatures };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  features: TentsAssessedFeatures,
  combination: TentsLevelCombination,
): boolean {
  return (Object.keys(combination) as (keyof TentsLevelCombination)[]).every(
    (key) => isInNumericRange(features[key], combination[key]),
  );
}

type AnalyzedTentsDifficulty = Extract<
  TentsDifficultyAnalysis,
  { status: "analyzed" }
>;

/**
 * 「どのテントがどの木のものか」が考えどころになる盤面か。どのレベルにも求める。
 * 置かないと、下のレベルが、数字と置ける所だけを見るパズルになる。
 */
function hasPairingCore({ reading }: AnalyzedTentsDifficulty): boolean {
  return (
    reading.needsPairing &&
    reading.hasUniquePairing &&
    reading.deepestBeforeEndgame &&
    reading.pairingBeforeEndgame
  );
}

export function assessTentsDifficulty(
  analysis: TentsDifficultyAnalysis,
): TentsDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      if (analysis.requiresTrial) {
        return { status: "out-of-range", reason: "requires-trial" };
      }
      const { scale, reading } = analysis;
      const features: TentsAssessedFeatures = {
        boardSize: scale.size,
        deepestReadingDepth: reading.deepestReadingDepth,
        stallCount: reading.stallCount,
        pairingStallCount: reading.pairingStallCount,
        combiningStallCount: reading.combiningStallCount,
        matchedTentCount: reading.matchedTentCount,
        entryRatio: reading.entryRatio,
      };
      const difficulty = difficultyLevels.find(
        ({ id }) =>
          hasPairingCore(analysis) &&
          matchesCombination(features, tentsLevelCombinations[id]),
      )?.id;
      return difficulty
        ? { status: "classified", difficulty, features }
        : { status: "out-of-range", reason: "unlisted-combination", features };
    }
  }
}
