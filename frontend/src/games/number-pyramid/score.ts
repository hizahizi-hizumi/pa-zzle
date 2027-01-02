import type { NumberPyramidSessionResult } from "@/games/number-pyramid/session/session";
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

export const NUMBER_PYRAMID_SCORE_MAXIMUMS = {
  speed: 70,
  accuracy: 30,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

export const NUMBER_PYRAMID_CORRECTION_PENALTY = 3;

export const NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const NUMBER_PYRAMID_SPEED_PER_EMPTY_CELL_MS = 15_000;
export const NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO = 3;

export type NumberPyramidPlayScore = PlayScore<
  keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS
>;

/** 基準時間を決める問題の量。 */
export type NumberPyramidScoredWorkload = { emptyCellCount: number };

type NumberPyramidPlayScoreInput = Pick<
  NumberPyramidSessionResult,
  "elapsedMs" | "correctionCount"
> & { workload: NumberPyramidScoredWorkload };

export function calculateNumberPyramidSpeedScoreRule({
  emptyCellCount,
}: NumberPyramidScoredWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS +
      emptyCellCount * NUMBER_PYRAMID_SPEED_PER_EMPTY_CELL_MS,
    NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateNumberPyramidTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<NumberPyramidPlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateNumberPyramidSpeedScoreRule(workload),
  );
}

export function calculateNumberPyramidPlayScore({
  elapsedMs,
  correctionCount,
  workload,
}: NumberPyramidPlayScoreInput): NumberPyramidPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      NUMBER_PYRAMID_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateNumberPyramidSpeedScoreRule(workload),
    ),
    accuracy: subtractWithFloor(
      NUMBER_PYRAMID_SCORE_MAXIMUMS.accuracy,
      correctionCount * NUMBER_PYRAMID_CORRECTION_PENALTY,
    ),
  });
}
