import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  WadoKaichinDifficultyAnalysis,
  WadoKaichinLevelFeatures,
} from "@/games/wado-kaichin/problem/difficulty-analysis";

export type WadoKaichinDifficulty = DifficultyLevel;

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

/** 続く字が1字だけの漢字があると、その漢字を見るだけで答えが決まり、見比べる挑戦が無い。 */
const MINIMUM_CONTINUATION_COUNT = 2;

/**
 * 答えが何番目に思い浮かぶかを主にして分け、上のレベルほど、続く字も、2つの漢字にだけ合う字も増やす。
 * 続く字が多くても、答えが真っ先に浮かぶ問題はやさしいため。境は人間の実プレイで確かめる前の暫定値。
 * 1つの漢字から一度に思い浮かぶのは7字ほどとみなし、答えがその境に当たる 7 番目の問題は、レベル4にも5にも入れない。
 */
export const wadoKaichinLevelCombinations = {
  "1": {
    earliestRank: { minimum: 1, maximum: 1 },
    secondRank: { minimum: 1, maximum: 2 },
    fewestContinuationCount: { minimum: 2, maximum: 6 },
    twoPlaceDecoyCount: { minimum: 0, maximum: 3 },
  },
  "2": {
    earliestRank: { minimum: 1, maximum: 1 },
    secondRank: { minimum: 3, maximum: 9 },
    fewestContinuationCount: { minimum: 3, maximum: 9 },
    twoPlaceDecoyCount: { minimum: 0, maximum: 6 },
  },
  "3": {
    earliestRank: { minimum: 2, maximum: 3 },
    secondRank: { minimum: 3, maximum: 12 },
    fewestContinuationCount: { minimum: 5, maximum: 14 },
    twoPlaceDecoyCount: { minimum: 1, maximum: 12 },
  },
  "4": {
    earliestRank: { minimum: 4, maximum: 6 },
    secondRank: { minimum: 5, maximum: 16 },
    fewestContinuationCount: { minimum: 8, maximum: 20 },
    twoPlaceDecoyCount: { minimum: 2, maximum: 16 },
  },
  "5": {
    earliestRank: { minimum: 8, maximum: 15 },
    secondRank: { minimum: 8, maximum: 20 },
    fewestContinuationCount: atLeast(12),
    twoPlaceDecoyCount: atLeast(3),
  },
} as const satisfies Record<
  WadoKaichinDifficulty,
  Record<keyof WadoKaichinLevelFeatures, NumericRange>
>;

/** `decided-by-one-kanji` は、漢字1つを見るだけで答えが決まる問題。 */
export type WadoKaichinDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: { reason: "decided-by-one-kanji" | "unlisted-combination" };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

export function findWadoKaichinLevel(
  features: WadoKaichinLevelFeatures,
): WadoKaichinDifficulty | null {
  const level = difficultyLevels.find(({ id }) => {
    const combination = wadoKaichinLevelCombinations[id];
    return (Object.keys(combination) as (keyof typeof combination)[]).every(
      (feature) => isInNumericRange(features[feature], combination[feature]),
    );
  });
  return level?.id ?? null;
}

export function assessWadoKaichinDifficulty(
  analysis: WadoKaichinDifficultyAnalysis,
): WadoKaichinDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { features } = analysis;
  if (features.fewestContinuationCount < MINIMUM_CONTINUATION_COUNT) {
    return { status: "out-of-range", reason: "decided-by-one-kanji" };
  }
  const difficulty = findWadoKaichinLevel(features);
  return difficulty === null
    ? { status: "out-of-range", reason: "unlisted-combination" }
    : { status: "classified", difficulty };
}
