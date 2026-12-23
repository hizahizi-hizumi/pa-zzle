import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NumericRange,
} from "@/games/difficulty";
import {
  analyzeKotobaAteDifficulty,
  type KotobaAteAnalysisScope,
  type KotobaAteCandidateFeatures,
  type KotobaAteDifficultyAnalysis,
  type KotobaAteNarrowingFeatures,
} from "@/games/kotoba-ate/problem/difficulty-analysis";
import type { KotobaAteMarkTable } from "@/games/kotoba-ate/problem/generation/mark-table";
import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";

export type KotobaAteDifficulty = DifficultyLevel;

export type KotobaAteLevelCriteria = {
  lookalikeCount: NumericRange;
  candidateCount: NumericRange;
};

/**
 * 似た言葉が7〜8なら、1つずつ試すと入れられる回数をわずかに超え、10以上なら大きく足りない。言葉の一覧が少し変わっても
 * レベルが飛びにくいよう、隣のレベルとの間を空ける。
 */
export const kotobaAteLevelCriteria = {
  "1": {
    lookalikeCount: { minimum: 1, maximum: 2 },
    candidateCount: { minimum: 4, maximum: 9 },
  },
  "2": {
    lookalikeCount: { minimum: 1, maximum: 2 },
    candidateCount: { minimum: 12, maximum: 25 },
  },
  "3": {
    lookalikeCount: { minimum: 4, maximum: 5 },
    candidateCount: { minimum: 20, maximum: 60 },
  },
  "4": {
    lookalikeCount: { minimum: 7, maximum: 8 },
    candidateCount: { minimum: 25, maximum: 80 },
  },
  "5": {
    lookalikeCount: { minimum: 10, maximum: Number.POSITIVE_INFINITY },
    candidateCount: { minimum: 30, maximum: 100 },
  },
} as const satisfies Record<KotobaAteDifficulty, KotobaAteLevelCriteria>;

export const kotobaAteAnalysisScope: KotobaAteAnalysisScope = {
  maximumCandidateCount: Math.max(
    ...Object.values(kotobaAteLevelCriteria).map(
      ({ candidateCount }) => candidateCount.maximum,
    ),
  ),
};

/** どのレベルの組み合わせにも当たらない（`unlisted-combination`）か、よく絞っても回数以内に当て切れない（`guess-limit`）。 */
export type KotobaAteOutOfRangeReason = "unlisted-combination" | "guess-limit";

export type KotobaAteDifficultyAssessment = DifficultyAssessment<{
  classified: {
    features: KotobaAteCandidateFeatures & KotobaAteNarrowingFeatures;
  };
  outOfRange: { reason: KotobaAteOutOfRangeReason };
  unsupported: never;
  invalid: { reason: "unlisted-word" };
}>;

export function findKotobaAteLevel({
  candidateCount,
  lookalikeCount,
}: KotobaAteCandidateFeatures): KotobaAteDifficulty | null {
  return (
    difficultyLevels.find(({ id }) => {
      const criteria = kotobaAteLevelCriteria[id];
      return (
        isInNumericRange(lookalikeCount, criteria.lookalikeCount) &&
        isInNumericRange(candidateCount, criteria.candidateCount)
      );
    })?.id ?? null
  );
}

export function assessKotobaAteDifficulty(
  analysis: KotobaAteDifficultyAnalysis,
): KotobaAteDifficultyAssessment {
  if (analysis.status === "invalid") {
    return { status: "invalid", reason: "unlisted-word" };
  }
  const { candidateCount, lookalikeCount, narrowing } = analysis;
  const difficulty = findKotobaAteLevel(analysis);
  if (difficulty === null || narrowing === null) {
    return { status: "out-of-range", reason: "unlisted-combination" };
  }
  if (narrowing.guaranteedGuessCount > KOTOBA_ATE_GUESS_LIMIT) {
    return { status: "out-of-range", reason: "guess-limit" };
  }
  return {
    status: "classified",
    difficulty,
    features: { candidateCount, lookalikeCount, ...narrowing },
  };
}

export function classifyKotobaAteProblem(
  problem: KotobaAteProblem,
  table: KotobaAteMarkTable,
): KotobaAteDifficultyAssessment {
  return assessKotobaAteDifficulty(
    analyzeKotobaAteDifficulty(problem, table, kotobaAteAnalysisScope),
  );
}
