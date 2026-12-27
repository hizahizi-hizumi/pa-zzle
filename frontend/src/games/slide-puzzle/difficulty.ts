import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { SlidePuzzleDifficultyAnalysis } from "@/games/slide-puzzle/problem/difficulty-analysis";
import type { SlidePuzzleProblemIdentity } from "@/games/slide-puzzle/problem/problem";
import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";

export type SlidePuzzleDifficulty = DifficultyLevel;

export const slidePuzzleMinimumOptimalMoveCountByBoardSize = {
  3: 12,
  4: 16,
  5: 24,
} as const satisfies Record<SlidePuzzleBoardSize, number>;

type SlidePuzzleDifficultyCriteria = {
  boardSize: SlidePuzzleBoardSize;
  detourMoveCount: NumericRange;
  scrambleLengths: readonly number[];
};

export const slidePuzzleDifficultyCriteria = {
  "1": {
    boardSize: 3,
    detourMoveCount: { minimum: 0, maximum: 3 },
    scrambleLengths: [20, 30, 40, 60],
  },
  "2": {
    boardSize: 4,
    detourMoveCount: { minimum: 2, maximum: 3 },
    scrambleLengths: [20, 25, 30, 35],
  },
  "3": {
    boardSize: 4,
    detourMoveCount: { minimum: 4, maximum: Number.POSITIVE_INFINITY },
    scrambleLengths: [30, 40, 60, 80],
  },
  "4": {
    boardSize: 5,
    detourMoveCount: { minimum: 5, maximum: 7 },
    scrambleLengths: [40, 50, 60, 70],
  },
  "5": {
    boardSize: 5,
    detourMoveCount: { minimum: 8, maximum: Number.POSITIVE_INFINITY },
    scrambleLengths: [60, 70, 80],
  },
} as const satisfies Record<
  SlidePuzzleDifficulty,
  SlidePuzzleDifficultyCriteria
>;

export type SlidePuzzleDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: { reason: "too-light" | "unlisted-combination" };
  unsupported: NoAssessmentDetail;
  invalid: never;
}>;

export function assessSlidePuzzleDifficulty(
  analysis: SlidePuzzleDifficultyAnalysis,
): SlidePuzzleDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: "unsupported" };
  }

  const { boardSize, optimalMoveCount, detourMoveCount } = analysis.features;
  if (
    optimalMoveCount < slidePuzzleMinimumOptimalMoveCountByBoardSize[boardSize]
  ) {
    return { status: "out-of-range", reason: "too-light" };
  }

  const difficulty = difficultyLevels.find(({ id }) => {
    const criteria = slidePuzzleDifficultyCriteria[id];
    return (
      criteria.boardSize === boardSize &&
      isInNumericRange(detourMoveCount, criteria.detourMoveCount)
    );
  })?.id;
  return difficulty
    ? { status: "classified", difficulty }
    : { status: "out-of-range", reason: "unlisted-combination" };
}

export function isSlidePuzzleProblemIdentityOfDifficulty(
  identity: SlidePuzzleProblemIdentity,
  difficulty: SlidePuzzleDifficulty,
): boolean {
  return (
    identity.conditions.size ===
    slidePuzzleDifficultyCriteria[difficulty].boardSize
  );
}
