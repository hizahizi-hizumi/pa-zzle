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

/** `expectedMistakeRate` は、先を読まずにくぼみから試す人の誤りの期待値を、ピースの数で割ったもの。ほかは `PackingPuzzleReadingFeatures` を参照。 */
type PackingPuzzleLevelRanges = {
  deepestReading: NumericRange;
  keenDeepestReading: NumericRange;
  followStepCount: NumericRange;
  heaviestSpotWeight: NumericRange;
  imaginedPlacementCount: NumericRange;
  settledBeforeDeepest: NumericRange;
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
 * 上がるたびに、要る読みの種類が1つ増える（見て分かる → 1個先 → 2個先 → 一本道 → 枝分かれ）。
 * - レベル3〜5 は、見落とさずに先まで追う人が読んでも同じ種類の読みが要る盤面だけにする。
 * - レベル5 は、始めから枝分かれを比べないと何も決まらず、1つ見つけてもまた止まる盤面だけにする。
 * - 盤面とピースを見比べて分かることに気づいた人には、下のレベルの読みで解ける盤面を外す（`readsAsLowerLevel`）。
 * - 枠の広さは許す範囲で、隣のレベルと1つ重ねる。
 * - 重さの上限は、1か所に何十通りも調べる所のある盤面と、同じレベルの中で飛び抜けて長くかかる盤面を外すために置く。
 * - 誤りの期待値は、読まなくても試すだけで早く埋まる盤面を上のレベルに入れず、試しにくすぎる盤面を下のレベルに入れないために幅を置く。
 * 境界は人間の実プレイで確かめる前の暫定値。
 */
export const packingPuzzleLevelCombinations = {
  "1": {
    frameSizes: [
      [5, 5],
      [5, 6],
    ],
    deepestReading: exactly(0),
    keenDeepestReading: exactly(0),
    followStepCount: exactly(0),
    heaviestSpotWeight: exactly(0),
    imaginedPlacementCount: exactly(0),
    settledBeforeDeepest: unbounded,
    widestSpotCandidateCount: atMost(8),
    // 始めの盤面で全部が決まり、順に埋める所が残らない盤面を外す。
    stepCount: atLeast(2),
    expectedMistakeRate: atMost(0.6),
  },
  "2": {
    frameSizes: [
      [5, 6],
      [6, 6],
    ],
    deepestReading: exactly(1),
    keenDeepestReading: exactly(1),
    followStepCount: exactly(0),
    heaviestSpotWeight: between(2, 10),
    imaginedPlacementCount: between(2, 12),
    settledBeforeDeepest: atMost(3),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: between(0.3, 2),
  },
  "3": {
    frameSizes: [
      [6, 6],
      [6, 7],
    ],
    deepestReading: exactly(2),
    keenDeepestReading: exactly(2),
    followStepCount: atLeast(1),
    heaviestSpotWeight: between(4, 18),
    imaginedPlacementCount: between(4, 24),
    settledBeforeDeepest: atMost(2),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: between(1, 3.2),
  },
  "4": {
    frameSizes: [
      [6, 7],
      [7, 7],
      [7, 8],
    ],
    deepestReading: exactly(3),
    keenDeepestReading: exactly(3),
    followStepCount: atLeast(1),
    heaviestSpotWeight: between(8, 28),
    imaginedPlacementCount: between(12, 48),
    settledBeforeDeepest: atMost(2),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: between(2, 6),
  },
  "5": {
    frameSizes: [
      [7, 8],
      [8, 8],
    ],
    deepestReading: exactly(4),
    keenDeepestReading: exactly(4),
    followStepCount: atLeast(2),
    heaviestSpotWeight: between(12, 40),
    imaginedPlacementCount: between(28, 84),
    settledBeforeDeepest: exactly(0),
    widestSpotCandidateCount: unbounded,
    stepCount: unbounded,
    expectedMistakeRate: between(4, 14),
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
    reason: "unlisted-combination" | "reads-as-lower-level";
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

/**
 * 盤面とピースを見比べて分かること（`attentivePackingPuzzleReaders`）に気づいた人には、下のレベルのどれかの読みで解けるか。
 * 枠が広いだけの問題を上のレベルに入れないよう、枠の広さと誤りの多さは比べない。
 * 下のレベルより浅い読みや軽い読みも当てるので、読みの深さも重さも上限だけを比べる。
 */
function readsAsLowerLevel(
  {
    readAttentively,
  }: Extract<PackingPuzzleDifficultyAnalysis, { status: "analyzed" }>,
  difficulty: PackingPuzzleDifficulty,
): boolean {
  const lowerLevels = difficultyLevels
    .slice(
      0,
      difficultyLevels.findIndex(({ id }) => id === difficulty),
    )
    .map(({ id }) => packingPuzzleLevelCombinations[id]);
  return readAttentively().some((reading) =>
    lowerLevels.some(
      ({ deepestReading, heaviestSpotWeight, imaginedPlacementCount }) =>
        reading.deepestReading <= deepestReading.maximum &&
        reading.heaviestSpotWeight <= heaviestSpotWeight.maximum &&
        reading.imaginedPlacementCount <= imaginedPlacementCount.maximum,
    ),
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
    keenDeepestReading: reading.keenDeepestReading,
    followStepCount: reading.followStepCount,
    heaviestSpotWeight: reading.heaviestSpotWeight,
    imaginedPlacementCount: reading.imaginedPlacementCount,
    settledBeforeDeepest: reading.settledBeforeDeepest,
    widestSpotCandidateCount: reading.widestSpotCandidateCount,
    stepCount: reading.stepCount,
    expectedMistakeRate: expectedMistakeCount / scale.pieceCount,
  };
  const difficulty = difficultyLevels.find(({ id }) =>
    matchesCombination(features, packingPuzzleLevelCombinations[id]),
  )?.id;
  if (difficulty === undefined) {
    return { status: "out-of-range", reason: "unlisted-combination", features };
  }
  return readsAsLowerLevel(analysis, difficulty)
    ? { status: "out-of-range", reason: "reads-as-lower-level", features }
    : { status: "classified", difficulty, features };
}

/**
 * レベルの枠の広さ（`frameSizes` と同じ並び）ごとの、枠から除くマスの数。枠の広さの1〜2割を3段階で除く。
 * 広い枠ほど多く除くのは、ピースが増えると答えが1つに決まりにくくなるため。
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
    [4, 5, 6],
    [5, 7, 8],
  ],
  "4": [
    [5, 7, 8],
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
