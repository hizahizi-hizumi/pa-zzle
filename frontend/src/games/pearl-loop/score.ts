import type { PearlLoopSolveWorkload } from "@/games/pearl-loop/problem/problem";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const PEARL_LOOP_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const PEARL_LOOP_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const PEARL_LOOP_SPEED_PER_THREAD_MS = 1_500;
export const PEARL_LOOP_SPEED_PER_PEARL_MS = 4_000;

export const PEARL_LOOP_SPEED_ZERO_SCORE_RATIO = 3;

export type PearlLoopPlayScore = PlayScore<
  keyof typeof PEARL_LOOP_SCORE_MAXIMUMS
>;

type PearlLoopPlayScoreInput = {
  elapsedMs: number;
  workload: PearlLoopSolveWorkload;
};

export function calculatePearlLoopSpeedFullScoreMs({
  threadCount,
  pearlCount,
}: PearlLoopSolveWorkload): number {
  return (
    PEARL_LOOP_SPEED_INITIAL_RECOGNITION_MS +
    threadCount * PEARL_LOOP_SPEED_PER_THREAD_MS +
    pearlCount * PEARL_LOOP_SPEED_PER_PEARL_MS
  );
}

export function calculatePearlLoopSpeedScoreRule(
  workload: PearlLoopSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculatePearlLoopSpeedFullScoreMs(workload),
    PEARL_LOOP_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculatePearlLoopTimeDeltaMs({
  elapsedMs,
  workload,
}: PearlLoopPlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculatePearlLoopSpeedScoreRule(workload),
  );
}

export function calculatePearlLoopPlayScore({
  elapsedMs,
  workload,
}: PearlLoopPlayScoreInput): PearlLoopPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      PEARL_LOOP_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculatePearlLoopSpeedScoreRule(workload),
    ),
  });
}
