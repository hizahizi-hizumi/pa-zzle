import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { LineConnectDifficultyAnalysis } from "@/games/line-connect/problem/difficulty-analysis";
import type { LineConnectGenerationConditions } from "@/games/line-connect/problem/problem";

export type LineConnectDifficulty = DifficultyLevel;

/**
 * 分類に使う特徴。
 * - `visibleStallCount`: 1マスか1つの丸のまわりを見れば抜けられる手詰まり（行き止まり・切り離し）の数。
 * - `overviewStallCount`: 空きの全体を見渡して抜ける手詰まり（横切り・くびれ）の数。
 */
export type LineConnectAssessedFeatures = {
  cellCount: number;
  stallCount: number;
  visibleStallCount: number;
  overviewStallCount: number;
  chainCount: number;
  longChainCount: number;
  readingDepth: number;
  detourLineCount: number;
  uniquenessAwareChainCount: number;
  entryRatio: number;
};

export type LineConnectLevelCombination = Record<
  keyof LineConnectAssessedFeatures,
  NumericRange
>;

export type LineConnectDifficultyAssessment = DifficultyAssessment<{
  classified: { features: LineConnectAssessedFeatures };
  outOfRange: {
    reason: "unlisted-combination";
    features: LineConnectAssessedFeatures;
  };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

const unbounded: NumericRange = {
  minimum: 0,
  maximum: Number.POSITIVE_INFINITY,
};

const none: NumericRange = { minimum: 0, maximum: 0 };

function atMost(maximum: number): NumericRange {
  return { minimum: 0, maximum };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

export const lineConnectLevelCombinations = {
  "1": {
    cellCount: { minimum: 25, maximum: 36 },
    stallCount: none,
    visibleStallCount: none,
    overviewStallCount: none,
    chainCount: none,
    longChainCount: none,
    readingDepth: none,
    detourLineCount: atLeast(2),
    uniquenessAwareChainCount: unbounded,
    entryRatio: unbounded,
  },
  "2": {
    cellCount: { minimum: 30, maximum: 49 },
    stallCount: { minimum: 2, maximum: 5 },
    visibleStallCount: atLeast(2),
    overviewStallCount: none,
    chainCount: none,
    longChainCount: none,
    readingDepth: { minimum: 1, maximum: 1 },
    detourLineCount: unbounded,
    uniquenessAwareChainCount: unbounded,
    entryRatio: atMost(0.5),
  },
  "3": {
    cellCount: { minimum: 42, maximum: 63 },
    stallCount: atLeast(3),
    visibleStallCount: unbounded,
    overviewStallCount: atLeast(1),
    chainCount: none,
    longChainCount: none,
    readingDepth: { minimum: 1, maximum: 1 },
    detourLineCount: unbounded,
    uniquenessAwareChainCount: unbounded,
    entryRatio: atMost(0.4),
  },
  "4": {
    cellCount: { minimum: 49, maximum: 72 },
    stallCount: atLeast(4),
    visibleStallCount: unbounded,
    overviewStallCount: unbounded,
    chainCount: { minimum: 2, maximum: 3 },
    longChainCount: unbounded,
    readingDepth: { minimum: 2, maximum: 3 },
    detourLineCount: unbounded,
    uniquenessAwareChainCount: unbounded,
    entryRatio: atMost(0.3),
  },
  "5": {
    cellCount: { minimum: 63, maximum: 80 },
    stallCount: atLeast(5),
    visibleStallCount: unbounded,
    overviewStallCount: unbounded,
    chainCount: { minimum: 5, maximum: 14 },
    longChainCount: atLeast(3),
    readingDepth: { minimum: 3, maximum: 5 },
    detourLineCount: unbounded,
    uniquenessAwareChainCount: atLeast(4),
    entryRatio: atMost(0.3),
  },
} as const satisfies Record<LineConnectDifficulty, LineConnectLevelCombination>;

export function assessLineConnectDifficulty(
  analysis: LineConnectDifficultyAnalysis,
): LineConnectDifficultyAssessment {
  switch (analysis.status) {
    case "invalid":
      return { status: "invalid" };
    case "unsupported":
      return { status: "unsupported" };
    case "analyzed": {
      const { cellCount, reading } = analysis;
      const features: LineConnectAssessedFeatures = {
        cellCount,
        stallCount: reading.stallCount,
        visibleStallCount: reading.deadEndCount + reading.cutOffCount,
        overviewStallCount: reading.crossingCount + reading.bottleneckCount,
        chainCount: reading.chainCount,
        longChainCount: reading.longChainCount,
        readingDepth: reading.readingDepth,
        detourLineCount: reading.detourLineCount,
        uniquenessAwareChainCount: reading.uniquenessAwareChainCount,
        entryRatio: reading.entryRatio,
      };
      const difficulty = difficultyLevels.find(({ id }) =>
        matchesCombination(features, lineConnectLevelCombinations[id]),
      )?.id;
      return difficulty
        ? { status: "classified", difficulty, features }
        : { status: "out-of-range", reason: "unlisted-combination", features };
    }
  }
}

function matchesCombination(
  features: LineConnectAssessedFeatures,
  combination: LineConnectLevelCombination,
): boolean {
  return (
    Object.keys(combination) as (keyof LineConnectAssessedFeatures)[]
  ).every((key) => isInNumericRange(features[key], combination[key]));
}

type BoardSupply = Omit<LineConnectGenerationConditions, "lineCount"> & {
  lineCounts: readonly number[];
};

// 最上位でも線を4回延ばした先までしか読ませないので、広い盤面では、それより深い読みの要る盤面を作らない。
const deepReading = { readingDepthLimit: 6, deepeningStepCount: 0 } as const;
const shallowReading = { readingDepthLimit: 4, deepeningStepCount: 0 } as const;
const deepenedReading = {
  readingDepthLimit: 4,
  deepeningStepCount: 60,
} as const;

const boardSupplies = {
  "1": [
    { width: 5, height: 5, lineCounts: [4, 5], ...deepReading },
    { width: 5, height: 6, lineCounts: [4, 5], ...deepReading },
    { width: 6, height: 6, lineCounts: [5, 6], ...deepReading },
  ],
  "2": [
    { width: 5, height: 6, lineCounts: [4, 5], ...deepReading },
    { width: 6, height: 6, lineCounts: [5, 6], ...deepReading },
    { width: 6, height: 7, lineCounts: [5, 6], ...deepReading },
    { width: 6, height: 8, lineCounts: [6, 7], ...deepReading },
    { width: 7, height: 7, lineCounts: [6, 7], ...deepReading },
  ],
  "3": [
    { width: 6, height: 7, lineCounts: [5, 6], ...deepReading },
    { width: 6, height: 8, lineCounts: [6, 7], ...deepReading },
    { width: 7, height: 7, lineCounts: [6, 7], ...deepReading },
    { width: 7, height: 8, lineCounts: [6, 7], ...shallowReading },
    { width: 7, height: 9, lineCounts: [7], ...deepReading },
    { width: 7, height: 9, lineCounts: [8], ...shallowReading },
  ],
  "4": [
    { width: 7, height: 7, lineCounts: [5, 6], ...deepReading },
    { width: 7, height: 8, lineCounts: [6, 7], ...shallowReading },
    { width: 7, height: 9, lineCounts: [7, 8], ...shallowReading },
    { width: 8, height: 8, lineCounts: [6, 7], ...shallowReading },
    { width: 8, height: 9, lineCounts: [7, 8], ...shallowReading },
  ],
  "5": [
    { width: 7, height: 9, lineCounts: [7, 8], ...deepenedReading },
    { width: 8, height: 8, lineCounts: [6, 7, 8], ...deepenedReading },
    { width: 8, height: 9, lineCounts: [7, 8], ...deepenedReading },
    { width: 8, height: 10, lineCounts: [8, 9], ...deepenedReading },
  ],
} as const satisfies Record<LineConnectDifficulty, readonly BoardSupply[]>;

/** その難易度の問題を集める生成条件。同じ大きさの盤面でも線の本数を散らす。 */
export function listLineConnectGenerationConditions(
  difficulty: LineConnectDifficulty,
): LineConnectGenerationConditions[] {
  return boardSupplies[difficulty].flatMap(({ lineCounts, ...conditions }) =>
    lineCounts.map((lineCount) => ({ ...conditions, lineCount })),
  );
}
