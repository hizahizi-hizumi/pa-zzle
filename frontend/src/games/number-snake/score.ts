import type { NumberSnakeSolveWorkload } from "@/games/number-snake/problem/problem";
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

export const NUMBER_SNAKE_SCORE_MAXIMUMS = {
  speed: 70,
  accuracy: 30,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

export const NUMBER_SNAKE_CORRECTION_PENALTY = 3;

export const NUMBER_SNAKE_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const NUMBER_SNAKE_SPEED_PER_HIDDEN_NUMBER_MS = 3_000;
export const NUMBER_SNAKE_SPEED_PER_CELL_READING_MS = 5_000;
export const NUMBER_SNAKE_SPEED_PER_IMMEDIATE_CONTRADICTION_MS = 10_000;
export const NUMBER_SNAKE_SPEED_PER_LOOKAHEAD_MS = 10_000;
export const NUMBER_SNAKE_SPEED_PER_HELD_NUMBER_MS = 6_000;

export const NUMBER_SNAKE_SPEED_ZERO_SCORE_RATIO = 2;

export type NumberSnakePlayScore = PlayScore<
  keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS
>;

type NumberSnakeTimeDeltaInput = {
  elapsedMs: number;
  workload: NumberSnakeSolveWorkload;
};

type NumberSnakePlayScoreInput = NumberSnakeTimeDeltaInput & {
  correctionCount: number;
};

export function calculateNumberSnakeSpeedScoreRule({
  hiddenNumberCount,
  cellReadingCount,
  immediateContradictionCount,
  lookaheadCount,
  heldNumberCount,
}: NumberSnakeSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    NUMBER_SNAKE_SPEED_INITIAL_RECOGNITION_MS +
      hiddenNumberCount * NUMBER_SNAKE_SPEED_PER_HIDDEN_NUMBER_MS +
      cellReadingCount * NUMBER_SNAKE_SPEED_PER_CELL_READING_MS +
      immediateContradictionCount *
        NUMBER_SNAKE_SPEED_PER_IMMEDIATE_CONTRADICTION_MS +
      lookaheadCount * NUMBER_SNAKE_SPEED_PER_LOOKAHEAD_MS +
      heldNumberCount * NUMBER_SNAKE_SPEED_PER_HELD_NUMBER_MS,
    NUMBER_SNAKE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateNumberSnakeTimeDeltaMs({
  elapsedMs,
  workload,
}: NumberSnakeTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateNumberSnakeSpeedScoreRule(workload),
  );
}

export function calculateNumberSnakePlayScore({
  elapsedMs,
  correctionCount,
  workload,
}: NumberSnakePlayScoreInput): NumberSnakePlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      NUMBER_SNAKE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateNumberSnakeSpeedScoreRule(workload),
    ),
    accuracy: subtractWithFloor(
      NUMBER_SNAKE_SCORE_MAXIMUMS.accuracy,
      correctionCount * NUMBER_SNAKE_CORRECTION_PENALTY,
    ),
  });
}
