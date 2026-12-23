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
import {
  measureTentsEntryRatio,
  type TentsReading,
  tentsReadings,
  traceTentsHumanSolve,
} from "@/games/tents/problem/generation/human-solver";
import { hasUniqueTentsPairing } from "@/games/tents/problem/generation/pairing";
import {
  type TentsReadingBoard,
  toTentCells,
} from "@/games/tents/problem/generation/reading-board";
import {
  getTentsTreeCountRange,
  type TentsGenerationConditions,
  tentsTreePlacements,
} from "@/games/tents/problem/problem";
import type { TentsPlacements } from "@/games/tents/puzzle/board";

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

/**
 * そのレベルに入りうるかを、軽い条件から見る。`false` の盤面は、分析して分類してもそのレベルにならない。
 * 問題集の候補の大半を、読みを全部たどらずに除くために使う。
 */
export function canMatchTentsLevel(
  board: TentsReadingBoard,
  solution: TentsPlacements,
  difficulty: TentsDifficulty,
): boolean {
  const { entryRatio, stallCount, deepestReadingDepth } =
    tentsLevelCombinations[difficulty];
  if (
    !isInNumericRange(measureTentsEntryRatio(board), entryRatio) ||
    !hasUniqueTentsPairing(board, toTentCells(solution))
  ) {
    return false;
  }
  const shallow = traceTentsHumanSolve(board, {
    readings: tentsReadings.filter(
      (reading) => getTentsReadingDepth(reading) < deepestReadingDepth.minimum,
    ),
  });
  if (
    shallow.status !== "stuck" ||
    shallow.stalls.length > stallCount.maximum
  ) {
    return false;
  }
  const rest = traceTentsHumanSolve(board, {
    readings: tentsReadings.filter(
      (reading) => getTentsReadingDepth(reading) <= deepestReadingDepth.maximum,
    ),
    startState: shallow.state,
  });
  return (
    rest.status === "solved" &&
    isInNumericRange(shallow.stalls.length + rest.stalls.length, stallCount)
  );
}

/** 候補番号ごとの生成条件。盤面の一辺 → 木の付け方 → 木の本数の順に巡回し、どの一辺にも同じ数の候補を当てる。 */
export function getTentsGenerationConditions(
  difficulty: TentsDifficulty,
  candidateIndex: number,
): TentsGenerationConditions {
  const { minimum, maximum } = tentsLevelCombinations[difficulty].boardSize;
  const sizeCount = maximum - minimum + 1;
  const size = minimum + (candidateIndex % sizeCount);
  const placementTurn = Math.floor(candidateIndex / sizeCount);
  const countTurn = Math.floor(placementTurn / tentsTreePlacements.length);
  const treeCounts = getTentsTreeCountRange(size);
  // L5 の22本は、ほとんど分類に当たらない。
  const largestTreeCount = treeCounts.maximum - (difficulty === "5" ? 1 : 0);
  return {
    size,
    treeCount:
      treeCounts.minimum +
      (countTurn % (largestTreeCount - treeCounts.minimum + 1)),
    treePlacement:
      tentsTreePlacements[placementTurn % tentsTreePlacements.length] ??
      "random",
  };
}
