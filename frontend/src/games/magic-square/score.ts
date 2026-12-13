import type { MagicSquareSolveWorkload } from "@/games/magic-square/problem/problem";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  subtractWithFloor,
  sumPlayScore,
} from "@/games/score";

export const MAGIC_SQUARE_SCORE_MAXIMUMS = {
  speed: 70,
  accuracy: 30,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

export const MAGIC_SQUARE_CORRECTION_PENALTY = 3;

export const MAGIC_SQUARE_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const MAGIC_SQUARE_SPEED_PER_CELL_MS = 1_500;
export const MAGIC_SQUARE_SPEED_PER_EMPTY_CELL_MS = 4_000;
export const MAGIC_SQUARE_SPEED_PER_STUCK_PLACE_MS = 20_000;
export const MAGIC_SQUARE_SPEED_PER_TIER3_PLACE_MS = 30_000;
export const MAGIC_SQUARE_SPEED_PER_REWORK_SWEEP_MS = 10_000;
export const MAGIC_SQUARE_SPEED_ZERO_SCORE_RATIO = 2;

export type MagicSquarePlayScore = PlayScore<
  keyof typeof MAGIC_SQUARE_SCORE_MAXIMUMS
>;

type MagicSquareTimeDeltaInput = {
  elapsedMs: number;
  workload: MagicSquareSolveWorkload;
};

type MagicSquarePlayScoreInput = MagicSquareTimeDeltaInput & {
  correctionCount: number;
};

/** 組を突き合わせた所で候補を絞り直した回数。巡は所ごとに、絞り直した回数に1を足した数。 */
export function countMagicSquareReworkSweeps({
  stuckPlaceCount,
  stuckSweepTotal,
}: MagicSquareSolveWorkload): number {
  return Math.max(0, stuckSweepTotal - stuckPlaceCount);
}

export function calculateMagicSquareSpeedFullScoreMs(
  workload: MagicSquareSolveWorkload,
): number {
  const { cellCount, emptyCellCount, stuckPlaceCount, tier3PlaceCount } =
    workload;
  return (
    MAGIC_SQUARE_SPEED_INITIAL_RECOGNITION_MS +
    cellCount * MAGIC_SQUARE_SPEED_PER_CELL_MS +
    emptyCellCount * MAGIC_SQUARE_SPEED_PER_EMPTY_CELL_MS +
    stuckPlaceCount * MAGIC_SQUARE_SPEED_PER_STUCK_PLACE_MS +
    tier3PlaceCount * MAGIC_SQUARE_SPEED_PER_TIER3_PLACE_MS +
    countMagicSquareReworkSweeps(workload) *
      MAGIC_SQUARE_SPEED_PER_REWORK_SWEEP_MS
  );
}

export function calculateMagicSquareSpeedScoreRule(
  workload: MagicSquareSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateMagicSquareSpeedFullScoreMs(workload),
    MAGIC_SQUARE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateMagicSquareTimeDeltaMs({
  elapsedMs,
  workload,
}: MagicSquareTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateMagicSquareSpeedScoreRule(workload),
  );
}

export function calculateMagicSquarePlayScore({
  elapsedMs,
  correctionCount,
  workload,
}: MagicSquarePlayScoreInput): MagicSquarePlayScore {
  const speed = calculateSpeedScore(
    MAGIC_SQUARE_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateMagicSquareSpeedScoreRule(workload),
  );
  const accuracy = subtractWithFloor(
    MAGIC_SQUARE_SCORE_MAXIMUMS.accuracy,
    correctionCount * MAGIC_SQUARE_CORRECTION_PENALTY,
  );
  return sumPlayScore({ speed, accuracy });
}
