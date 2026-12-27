import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  ShuttleParkingDifficultyAnalysis,
  ShuttleParkingDifficultyFeatures,
} from "@/games/shuttle-parking/problem/difficulty-analysis";
import type { ShuttleParkingGenerationProfile } from "@/games/shuttle-parking/problem/generator";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";

export type ShuttleParkingDifficulty = DifficultyLevel;

// 判定の決まりが変わったら上げる。
export const SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION = "1";

type ShuttleParkingDifficultyCriteria = {
  generationProfile: ShuttleParkingGenerationProfile;
} & Record<keyof ShuttleParkingDifficultyFeatures, NumericRange>;

const anyRate: NumericRange = {
  minimum: Number.NEGATIVE_INFINITY,
  maximum: Number.POSITIVE_INFINITY,
};

export const shuttleParkingDifficultyCriteria = {
  "1": {
    generationProfile: {
      size: 7,
      carCount: { minimum: 10, maximum: 12 },
      colorCount: 3,
    },
    // 何を出しても解ける問題を除く。
    randomStuckRate: { minimum: 0.05, maximum: Number.POSITIVE_INFINITY },
    naturalStuckRate: { minimum: Number.NEGATIVE_INFINITY, maximum: 0.05 },
    lookAheadStuckRate: { minimum: Number.NEGATIVE_INFINITY, maximum: 0.05 },
  },
  "2": {
    generationProfile: {
      size: 8,
      carCount: { minimum: 14, maximum: 16 },
      colorCount: 4,
    },
    randomStuckRate: anyRate,
    naturalStuckRate: { minimum: 0.05, maximum: 0.35, excludesMinimum: true },
    lookAheadStuckRate: { minimum: Number.NEGATIVE_INFINITY, maximum: 0.1 },
  },
  "3": {
    generationProfile: {
      size: 9,
      carCount: { minimum: 19, maximum: 21 },
      colorCount: 5,
    },
    randomStuckRate: anyRate,
    naturalStuckRate: { minimum: 0.35, maximum: 0.7, excludesMinimum: true },
    lookAheadStuckRate: { minimum: 0.1, maximum: 0.3, excludesMinimum: true },
  },
  "4": {
    generationProfile: {
      size: 10,
      carCount: { minimum: 24, maximum: 26 },
      colorCount: 5,
    },
    randomStuckRate: anyRate,
    naturalStuckRate: { minimum: 0.7, maximum: 0.9, excludesMinimum: true },
    lookAheadStuckRate: { minimum: 0.3, maximum: 0.6, excludesMinimum: true },
  },
  "5": {
    generationProfile: {
      size: 11,
      carCount: { minimum: 29, maximum: 32 },
      colorCount: 6,
    },
    randomStuckRate: anyRate,
    naturalStuckRate: {
      minimum: 0.9,
      maximum: Number.POSITIVE_INFINITY,
      excludesMinimum: true,
    },
    lookAheadStuckRate: {
      minimum: 0.6,
      maximum: Number.POSITIVE_INFINITY,
      excludesMinimum: true,
    },
  },
} as const satisfies Record<
  ShuttleParkingDifficulty,
  ShuttleParkingDifficultyCriteria
>;

export type ShuttleParkingDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange: { reason: "unlisted-combination" };
  unsupported: { reason: "too-many-states" };
  invalid: { reason: "unsolvable" };
}>;

function hasGenerationProfile(
  { size, carCount, colorCount }: ShuttleParkingGenerationProfile,
  { lot }: ShuttleParkingProblem,
): boolean {
  return (
    lot.size === size &&
    isInNumericRange(lot.cars.length, carCount) &&
    new Set(lot.cars.map(({ color }) => color)).size === colorCount
  );
}

export function assessShuttleParkingDifficulty(
  problem: ShuttleParkingProblem,
  analysis: ShuttleParkingDifficultyAnalysis,
): ShuttleParkingDifficultyAssessment {
  if (analysis.status !== "analyzed") return analysis;
  const { features } = analysis;
  const difficulty = difficultyLevels.find(({ id }) => {
    const criteria = shuttleParkingDifficultyCriteria[id];
    return (
      hasGenerationProfile(criteria.generationProfile, problem) &&
      isInNumericRange(features.randomStuckRate, criteria.randomStuckRate) &&
      isInNumericRange(features.naturalStuckRate, criteria.naturalStuckRate) &&
      isInNumericRange(features.lookAheadStuckRate, criteria.lookAheadStuckRate)
    );
  })?.id;
  return difficulty
    ? { status: "classified", difficulty }
    : { status: "out-of-range", reason: "unlisted-combination" };
}
