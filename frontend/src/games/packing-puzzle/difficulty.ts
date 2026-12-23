import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type { PackingPuzzleDifficultyAnalysis } from "@/games/packing-puzzle/problem/difficulty-analysis";
import type { PackingPuzzleCandidateConditions } from "@/games/packing-puzzle/problem/generator";

export type PackingPuzzleDifficulty = DifficultyLevel;

/** 枠の短い辺と長い辺のマスの数。 */
type FrameSize = readonly [shorter: number, longer: number];

/** `expectedMistakeRate` は、先を読まずに試す人の誤りの期待値を、ピースの数で割ったもの。ほかは `PackingPuzzleReadingFeatures` を参照。 */
type PackingPuzzleLevelRanges = {
  deepestReading: NumericRange;
  deepStepCount: NumericRange;
  sequentialDeepStepCount: NumericRange;
  heaviestSpotWeight: NumericRange;
  settledBeforeStall: NumericRange;
  widestSpotCandidateCount: NumericRange;
  stepCount: NumericRange;
  expectedMistakeRate: NumericRange;
};

export type PackingPuzzleLevelCombination = PackingPuzzleLevelRanges & {
  frameSizes: readonly FrameSize[];
};

const unbounded: NumericRange = {
  minimum: Number.NEGATIVE_INFINITY,
  maximum: Number.POSITIVE_INFINITY,
};

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function atMost(maximum: number): NumericRange {
  return { minimum: Number.NEGATIVE_INFINITY, maximum };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/**
 * L1〜L4 は、上がるたびに要る読みの種類が1つ増える（見て分かる → 1手先 → 2手先 → 3手先）。
 * L5 は種類ではなく回数で分け、2手先以上の読みが2回以上要る。
 * - 枠の広さは許す範囲で、隣のレベルと1つ重ねる。
 * - 1か所の重さの上限は、読みは浅くても何十通りも調べる所のある盤面を外すために置く。
 * - 誤りの期待値の下限は、読まなくても試すだけで早く埋まる盤面を上のレベルに入れないために置く。
 * - L4 は、置く順の数え方を変えると2手先以上が2回になり L5 に寄る盤面を外す。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const packingPuzzleLevelCombinations = {
  "1": {
    frameSizes: [
      [5, 5],
      [5, 6],
    ],
    deepestReading: exactly(0),
    deepStepCount: exactly(0),
    sequentialDeepStepCount: unbounded,
    heaviestSpotWeight: exactly(0),
    settledBeforeStall: unbounded,
    widestSpotCandidateCount: atMost(8),
    // 始めの盤面で全部が決まり、順に埋める所が残らない盤面を外す。
    stepCount: atLeast(2),
    expectedMistakeRate: unbounded,
  },
  "2": {
    frameSizes: [
      [5, 6],
      [6, 6],
    ],
    deepestReading: exactly(1),
    deepStepCount: exactly(0),
    sequentialDeepStepCount: unbounded,
    heaviestSpotWeight: between(1, 6),
    settledBeforeStall: atMost(3),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: unbounded,
  },
  "3": {
    frameSizes: [
      [6, 6],
      [6, 7],
    ],
    deepestReading: exactly(2),
    deepStepCount: atLeast(1),
    sequentialDeepStepCount: unbounded,
    heaviestSpotWeight: between(2, 12),
    settledBeforeStall: atMost(2),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: atLeast(0.5),
  },
  "4": {
    frameSizes: [
      [6, 7],
      [7, 7],
      [7, 8],
    ],
    deepestReading: exactly(3),
    deepStepCount: exactly(1),
    sequentialDeepStepCount: exactly(1),
    heaviestSpotWeight: between(4, 16),
    settledBeforeStall: atMost(2),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: atLeast(1),
  },
  "5": {
    frameSizes: [
      [7, 8],
      [8, 8],
    ],
    deepestReading: exactly(3),
    deepStepCount: atLeast(2),
    sequentialDeepStepCount: unbounded,
    heaviestSpotWeight: between(6, 24),
    settledBeforeStall: atMost(1),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: atLeast(2),
  },
} as const satisfies Record<
  PackingPuzzleDifficulty,
  PackingPuzzleLevelCombination
>;

export type PackingPuzzleAssessedFeatures = Record<
  keyof PackingPuzzleLevelRanges,
  number
> & { frameSize: FrameSize };

export type PackingPuzzleDifficultyAssessment = DifficultyAssessment<{
  classified: { features: PackingPuzzleAssessedFeatures };
  outOfRange: {
    reason: "unlisted-combination";
    features: PackingPuzzleAssessedFeatures;
  };
  unsupported: NoAssessmentDetail;
  invalid: NoAssessmentDetail;
}>;

function matchesCombination(
  { frameSize, ...features }: PackingPuzzleAssessedFeatures,
  { frameSizes, ...ranges }: PackingPuzzleLevelCombination,
): boolean {
  return (
    frameSizes.some(
      ([shorter, longer]) =>
        shorter === frameSize[0] && longer === frameSize[1],
    ) &&
    (Object.keys(ranges) as (keyof PackingPuzzleLevelRanges)[]).every((key) =>
      isInNumericRange(features[key], ranges[key]),
    )
  );
}

export function assessPackingPuzzleDifficulty(
  analysis: PackingPuzzleDifficultyAnalysis,
): PackingPuzzleDifficultyAssessment {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { scale, reading, expectedMistakeCount } = analysis;
  const features: PackingPuzzleAssessedFeatures = {
    frameSize: [
      Math.min(scale.rowCount, scale.columnCount),
      Math.max(scale.rowCount, scale.columnCount),
    ],
    deepestReading: reading.deepestReading,
    deepStepCount: reading.deepStepCount,
    sequentialDeepStepCount: reading.sequentialDeepStepCount,
    heaviestSpotWeight: reading.heaviestSpotWeight,
    settledBeforeStall: reading.settledBeforeStall,
    widestSpotCandidateCount: reading.widestSpotCandidateCount,
    stepCount: reading.stepCount,
    expectedMistakeRate: expectedMistakeCount / scale.pieceCount,
  };
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, packingPuzzleLevelCombinations[id]),
  )?.id;
  return difficulty
    ? { status: "classified", difficulty, features }
    : { status: "out-of-range", reason: "unlisted-combination", features };
}

/**
 * レベルの枠の広さ（`frameSizes` と同じ並び）ごとの、枠から除くマスの数。枠の広さの1〜2割を3段階で除く。
 * 上のレベルほど多く除くのは、ピースが増えると答えが1つに決まりにくくなるため。
 */
const closedCellCountsByLevel = {
  "1": [
    [2, 4, 5],
    [3, 4, 6],
  ],
  "2": [
    [3, 4, 6],
    [4, 5, 7],
  ],
  "3": [
    [4, 6, 7],
    [5, 7, 8],
  ],
  "4": [
    [6, 8, 9],
    [7, 9, 11],
    [8, 10, 12],
  ],
  "5": [
    [9, 11, 12],
    [10, 12, 14],
  ],
} as const satisfies Record<
  PackingPuzzleDifficulty,
  readonly (readonly [number, number, number])[]
>;

const holeCounts = [0, 1, 2] as const;

/** レベルの問題の候補を作る条件。候補の番号の順に巡回する。枠の広さは1つごとに替わり、`frameSizes` の並びで一周する。 */
export function listPackingPuzzleCandidateConditions(
  difficulty: PackingPuzzleDifficulty,
): PackingPuzzleCandidateConditions[] {
  const { frameSizes } = packingPuzzleLevelCombinations[difficulty];
  return ([0, 1, 2] as const).flatMap((share) =>
    holeCounts.flatMap((holeCount) =>
      frameSizes.map(([shorter, longer], sizeIndex) => ({
        rowCount: longer,
        columnCount: shorter,
        closedCellCount: closedCellCountsByLevel[difficulty][sizeIndex]![share],
        holeCount,
      })),
    ),
  );
}
