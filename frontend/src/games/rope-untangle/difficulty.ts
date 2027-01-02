import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  RopeUntangleDifficultyAnalysis,
  RopeUntangleDifficultyFeatures,
} from "@/games/rope-untangle/problem/difficulty-analysis";
import type { RopeUntangleGenerationConditions } from "@/games/rope-untangle/problem/problem";

export type RopeUntangleDifficulty = DifficultyLevel;

type BoardSize = { holeCount: number; emptyHoleCount: number };

export type RopeUntangleLevelCombination = {
  /**
   * 先読みとどける手は、盤の良さを重なりの数だけで見た値と、ほどけたロープの数も見た値の、両方がこの範囲に入ること。
   * 遊ぶ人がどちらで進み具合を見ていても、同じレベルになるようにするため。
   */
  lookaheadMoveCount: NumericRange;
  setAsideMoveCount: NumericRange;
  solvedByFreeing: boolean;
  pinnedEndCount: NumericRange;
  /** 強さの根拠にはせず、短すぎる問題と長すぎる問題を外すのに使う。 */
  minimumMoveCount: NumericRange;
  boardSizes: readonly BoardSize[];
};

export type RopeUntangleDifficultyAssessment = DifficultyAssessment<{
  classified: { features: RopeUntangleDifficultyFeatures };
  outOfRange: {
    reason: "too-light" | "too-heavy" | "unlisted-combination";
    features: RopeUntangleDifficultyFeatures;
  };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

const holes10: BoardSize = { holeCount: 10, emptyHoleCount: 2 };
const holes12: BoardSize = { holeCount: 12, emptyHoleCount: 2 };
const holes13: BoardSize = { holeCount: 13, emptyHoleCount: 1 };
const holes14: BoardSize = { holeCount: 14, emptyHoleCount: 2 };
const holes15: BoardSize = { holeCount: 15, emptyHoleCount: 1 };

export const ropeUntangleLevelCombinations = {
  "1": {
    lookaheadMoveCount: exactly(1),
    setAsideMoveCount: exactly(0),
    solvedByFreeing: true,
    pinnedEndCount: exactly(0),
    minimumMoveCount: { minimum: 3, maximum: 4 },
    boardSizes: [holes10, holes12, holes13, holes14],
  },
  "2": {
    lookaheadMoveCount: exactly(1),
    setAsideMoveCount: exactly(0),
    solvedByFreeing: false,
    pinnedEndCount: exactly(0),
    minimumMoveCount: { minimum: 4, maximum: 6 },
    boardSizes: [holes12, holes13, holes14],
  },
  "3": {
    lookaheadMoveCount: exactly(2),
    setAsideMoveCount: exactly(1),
    solvedByFreeing: false,
    pinnedEndCount: exactly(0),
    minimumMoveCount: { minimum: 4, maximum: 7 },
    boardSizes: [holes13, holes14, holes15],
  },
  "4": {
    lookaheadMoveCount: exactly(3),
    setAsideMoveCount: atLeast(2),
    solvedByFreeing: false,
    pinnedEndCount: { minimum: 1, maximum: 2 },
    minimumMoveCount: { minimum: 5, maximum: 9 },
    boardSizes: [holes13, holes15],
  },
  "5": {
    lookaheadMoveCount: { minimum: 4, maximum: 5 },
    setAsideMoveCount: atLeast(2),
    solvedByFreeing: false,
    pinnedEndCount: { minimum: 1, maximum: 3 },
    minimumMoveCount: { minimum: 6, maximum: 12 },
    boardSizes: [holes13, holes15],
  },
} as const satisfies Record<
  RopeUntangleDifficulty,
  RopeUntangleLevelCombination
>;

const LIGHTEST_MINIMUM_MOVE_COUNT = 3;
const HEAVIEST_MINIMUM_MOVE_COUNT = 12;
const DEEPEST_LOOKAHEAD_MOVE_COUNT = 5;

function matchesCombination(
  features: RopeUntangleDifficultyFeatures,
  combination: RopeUntangleLevelCombination,
): boolean {
  return (
    features.solvedByFreeing === combination.solvedByFreeing &&
    combination.boardSizes.some(
      ({ holeCount, emptyHoleCount }) =>
        features.holeCount === holeCount &&
        features.emptyHoleCount === emptyHoleCount,
    ) &&
    isInNumericRange(features.pinnedEndCount, combination.pinnedEndCount) &&
    isInNumericRange(features.minimumMoveCount, combination.minimumMoveCount) &&
    Object.values(features.lookaheadMoveCounts).every((count) =>
      isInNumericRange(count, combination.lookaheadMoveCount),
    ) &&
    Object.values(features.setAsideMoveCounts).every((count) =>
      isInNumericRange(count, combination.setAsideMoveCount),
    )
  );
}

export function assessRopeUntangleDifficulty(
  analysis: RopeUntangleDifficultyAnalysis,
): RopeUntangleDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { features } = analysis;
  if (
    features.solvedByAnyFreeingOrder ||
    features.minimumMoveCount < LIGHTEST_MINIMUM_MOVE_COUNT
  ) {
    return { status: "out-of-range", reason: "too-light", features };
  }
  if (
    features.lookaheadMoveCounts.byCrossings > DEEPEST_LOOKAHEAD_MOVE_COUNT ||
    features.minimumMoveCount > HEAVIEST_MINIMUM_MOVE_COUNT
  ) {
    return { status: "out-of-range", reason: "too-heavy", features };
  }
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, ropeUntangleLevelCombinations[id]),
  )?.id;
  return difficulty === undefined
    ? { status: "out-of-range", reason: "unlisted-combination", features }
    : { status: "classified", difficulty, features };
}

/** そのレベルの問題を集める、盤の大きさと動かせない端の数の組。 */
export function listRopeUntangleGenerationConditions(
  difficulty: RopeUntangleDifficulty,
): RopeUntangleGenerationConditions[] {
  const { boardSizes, pinnedEndCount } =
    ropeUntangleLevelCombinations[difficulty];
  return boardSizes.flatMap(({ holeCount, emptyHoleCount }) =>
    Array.from(
      { length: pinnedEndCount.maximum - pinnedEndCount.minimum + 1 },
      (_, index) => ({
        holeCount,
        ropeCount: (holeCount - emptyHoleCount) / 2,
        pinnedEndCount: pinnedEndCount.minimum + index,
      }),
    ),
  );
}
