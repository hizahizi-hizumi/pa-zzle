import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import {
  TSUME_SHOGI_DEEP_DECOY_MINIMUM_REMAINING_PLIES,
  type TsumeShogiDifficultyAnalysis,
  type TsumeShogiDifficultyFeatures,
} from "@/games/tsume-shogi/problem/difficulty-analysis";
import {
  copyTsumeShogiGenerationConditions,
  type TsumeShogiGenerationConditions,
  type TsumeShogiGenerationPlies,
  type TsumeShogiRootCheckRange,
} from "@/games/tsume-shogi/problem/problem";

export type TsumeShogiDifficulty = DifficultyLevel;

/** 生成条件はidentityとseedに残るため、上限を無限大ではなく整数で表す。 */
const UNBOUNDED_GENERATION_ROOT_CHECKS = 99;

export type TsumeShogiLevelCombination = {
  rootChecks: NumericRange;
  plausibleWrong: NumericRange;
  deepDecoyCount: NumericRange;
  lineComparison?: {
    minimumTesujiKindCount: number;
    minimumDefenseBranching: number;
  };
  generationRootChecks: TsumeShogiRootCheckRange;
};

export const tsumeShogiLevelCombinations = {
  "1": {
    rootChecks: { minimum: 1, maximum: 4 },
    plausibleWrong: { minimum: 0, maximum: 0 },
    deepDecoyCount: { minimum: 0, maximum: 0 },
    generationRootChecks: { minimum: 1, maximum: 4 },
  },
  "2": {
    rootChecks: { minimum: 1, maximum: 10 },
    plausibleWrong: { minimum: 0, maximum: 5 },
    deepDecoyCount: { minimum: 0, maximum: 0 },
    generationRootChecks: { minimum: 2, maximum: 10 },
  },
  "3": {
    rootChecks: { minimum: 1, maximum: Number.POSITIVE_INFINITY },
    plausibleWrong: { minimum: 1, maximum: Number.POSITIVE_INFINITY },
    deepDecoyCount: { minimum: 1, maximum: 2 },
    generationRootChecks: { minimum: 3, maximum: 12 },
  },
  "4": {
    rootChecks: { minimum: 1, maximum: Number.POSITIVE_INFINITY },
    plausibleWrong: { minimum: 3, maximum: Number.POSITIVE_INFINITY },
    deepDecoyCount: { minimum: 3, maximum: 5 },
    lineComparison: { minimumTesujiKindCount: 2, minimumDefenseBranching: 2 },
    generationRootChecks: {
      minimum: 6,
      maximum: UNBOUNDED_GENERATION_ROOT_CHECKS,
    },
  },
  "5": {
    rootChecks: { minimum: 1, maximum: Number.POSITIVE_INFINITY },
    plausibleWrong: { minimum: 6, maximum: Number.POSITIVE_INFINITY },
    deepDecoyCount: { minimum: 6, maximum: Number.POSITIVE_INFINITY },
    lineComparison: { minimumTesujiKindCount: 2, minimumDefenseBranching: 2 },
    generationRootChecks: {
      minimum: 10,
      maximum: UNBOUNDED_GENERATION_ROOT_CHECKS,
    },
  },
} as const satisfies Record<TsumeShogiDifficulty, TsumeShogiLevelCombination>;

export type TsumeShogiDifficultyAssessment = DifficultyAssessment<{
  classified: { deepDecoyCount: number };
  outOfRange: { reason: "mate-in-one" | "unlisted-combination" };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function hasLineComparison(
  features: TsumeShogiDifficultyFeatures,
  lineComparison: TsumeShogiLevelCombination["lineComparison"],
): boolean {
  return (
    lineComparison === undefined ||
    features.tesujiKindCount >= lineComparison.minimumTesujiKindCount ||
    features.defenseBranching >= lineComparison.minimumDefenseBranching
  );
}

function matchesLevelCombination(
  features: TsumeShogiDifficultyFeatures,
  combination: TsumeShogiLevelCombination,
): boolean {
  return (
    isInNumericRange(features.rootChecks, combination.rootChecks) &&
    isInNumericRange(features.plausibleWrong, combination.plausibleWrong) &&
    isInNumericRange(features.deepDecoyCount, combination.deepDecoyCount) &&
    hasLineComparison(features, combination.lineComparison)
  );
}

export function assessTsumeShogiDifficulty(
  analysis: TsumeShogiDifficultyAnalysis,
): TsumeShogiDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      if (analysis.plies === 1) {
        return { status: "out-of-range", reason: "mate-in-one" };
      }
      const { features } = analysis;
      const difficulty = difficultyLevels.find(({ id }) =>
        matchesLevelCombination(features, tsumeShogiLevelCombinations[id]),
      )?.id;
      return difficulty
        ? {
            status: "classified",
            difficulty,
            deepDecoyCount: features.deepDecoyCount,
          }
        : { status: "out-of-range", reason: "unlisted-combination" };
    }
  }
}

const levelGenerationPlies = [3, 5] as const satisfies readonly Exclude<
  TsumeShogiGenerationPlies,
  1
>[];

/** 最終手の駒打ちへの偏りを抑える。5手詰はレベル1に分類された候補が27件中2件だったため足さない（詰将棋難易度.md §9）。 */
const supplementalGenerationConditions: Partial<
  Record<TsumeShogiDifficulty, readonly TsumeShogiGenerationConditions[]>
> = {
  "1": [
    {
      plies: 3,
      rootChecks: tsumeShogiLevelCombinations["1"].generationRootChecks,
      baseMate: "board-move",
    },
  ],
};

export function listTsumeShogiGenerationConditions(
  difficulty: TsumeShogiDifficulty,
): TsumeShogiGenerationConditions[] {
  const { deepDecoyCount, generationRootChecks } =
    tsumeShogiLevelCombinations[difficulty];
  const conditions: TsumeShogiGenerationConditions[] = [
    ...levelGenerationPlies
      .filter(
        (plies) =>
          deepDecoyCount.minimum === 0 ||
          plies >= TSUME_SHOGI_DEEP_DECOY_MINIMUM_REMAINING_PLIES,
      )
      .map((plies) => ({ plies, rootChecks: { ...generationRootChecks } })),
    ...(supplementalGenerationConditions[difficulty] ?? []).map(
      copyTsumeShogiGenerationConditions,
    ),
  ];
  // 上の端の詰み上がりから逆算した候補だけでは、玉から見た攻方の手順が同じ問題が多く、レベルの中で手順の重ならない問題が
  // 足りないため。
  return [
    ...conditions,
    ...conditions.map((condition) => ({
      ...copyTsumeShogiGenerationConditions(condition),
      baseKingArea: "middle" as const,
    })),
  ];
}

export function isTsumeShogiSupplementalGenerationConditions(
  conditions: TsumeShogiGenerationConditions,
): boolean {
  return conditions.baseMate !== undefined;
}
