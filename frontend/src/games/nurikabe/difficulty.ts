import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { NurikabeDifficultyAnalysis } from "@/games/nurikabe/problem/difficulty-analysis";
import { NURIKABE_LONG_TRIAL_ROUNDS } from "@/games/nurikabe/problem/generation/human-solver";

export type NurikabeDifficulty = DifficultyLevel;

export type NurikabeDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: { reason: "too-light" | "long-trial" | "unlisted-combination" };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

/** `boardSize` は正方形の盤の一辺。 */
export const nurikabeLevelCombinations = {
  "1": {
    maximumTier: { minimum: 1, maximum: 2 },
    boardSize: { minimum: 6, maximum: 8 },
  },
  "2": {
    maximumTier: { minimum: 3, maximum: 3 },
    boardSize: { minimum: 7, maximum: 9 },
  },
  "3": {
    maximumTier: { minimum: 4, maximum: 4 },
    boardSize: { minimum: 8, maximum: 10 },
  },
  "4": {
    maximumTier: { minimum: 5, maximum: 5 },
    boardSize: { minimum: 9, maximum: 12 },
  },
  "5": {
    maximumTier: { minimum: 6, maximum: 6 },
    boardSize: { minimum: 10, maximum: 12 },
  },
} as const satisfies Record<
  NurikabeDifficulty,
  { maximumTier: NumericRange; boardSize: NumericRange }
>;

const TOO_LIGHT_MAXIMUM_ROUND_COUNT = 3;

export function assessNurikabeDifficulty(
  analysis: NurikabeDifficultyAnalysis,
): NurikabeDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      const { features, scale } = analysis;
      if (features.roundCount <= TOO_LIGHT_MAXIMUM_ROUND_COUNT) {
        return { status: "out-of-range", reason: "too-light" };
      }
      if (
        features.maximumTier === 6 &&
        features.longTrialChainMaximum > NURIKABE_LONG_TRIAL_ROUNDS
      ) {
        return { status: "out-of-range", reason: "long-trial" };
      }
      const level = difficultyLevels.find(({ id }) =>
        isInNumericRange(
          features.maximumTier,
          nurikabeLevelCombinations[id].maximumTier,
        ),
      );
      if (
        !level ||
        scale.width !== scale.height ||
        !isInNumericRange(
          scale.width,
          nurikabeLevelCombinations[level.id].boardSize,
        )
      ) {
        return { status: "out-of-range", reason: "unlisted-combination" };
      }
      return { status: "classified", difficulty: level.id };
    }
  }
}

export function isSameNurikabeAssessment(
  left: NurikabeDifficultyAssessment,
  right: NurikabeDifficultyAssessment,
): boolean {
  if (left.status === "classified") {
    return (
      right.status === "classified" && left.difficulty === right.difficulty
    );
  }
  if (left.status === "out-of-range") {
    return right.status === "out-of-range" && left.reason === right.reason;
  }
  return left.status === right.status;
}
