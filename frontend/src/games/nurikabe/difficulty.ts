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

/**
 * - `too-light`: 同時に決める段が少なすぎて、読む所がほとんど無い。
 * - `long-trial`: 仮に塗ってから矛盾が見えるまでが長すぎる（推理ではなく試行錯誤になる）。
 * - `unlisted-combination`: 要る読みで決まるレベルが、その盤の大きさを許さない。
 */
export type NurikabeDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: { reason: "too-light" | "long-trial" | "unlisted-combination" };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

/**
 * レベルごとの、要る読みの段（読むモデルの最も高い段）と、許す盤の大きさ（正方形の一辺）。
 * 段1 基本・段2 届く範囲はレベル1、段3 つながりの急所はレベル2、段4 島の形はレベル3、段5 短い仮置きはレベル4、
 * 段6 長い仮置きはレベル5。盤は上のレベルほど広く許し、隣のレベルと重ねて、重なった大きさでは読みの段だけで分ける。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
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

/** 同時に決める段がこの数以下で解き終わる問題は、読む所がほとんど無いので出さない。 */
const TOO_LIGHT_ROUND_COUNT = 3;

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
      if (features.roundCount <= TOO_LIGHT_ROUND_COUNT) {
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

/** 分類の結果が同じか。レベルが同じか、同じ理由で提供範囲外なら同じ。 */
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
