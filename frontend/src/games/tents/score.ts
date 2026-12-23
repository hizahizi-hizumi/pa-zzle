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
import type { TentsSolveWorkload } from "@/games/tents/problem/problem";

export const TENTS_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

export const TENTS_REMOVED_TENT_PENALTY = 5;

export const TENTS_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const TENTS_SPEED_PER_TREE_MS = 10_000;

export const TENTS_SPEED_ZERO_SCORE_RATIO = 2;

export type TentsPlayScore = PlayScore<keyof typeof TENTS_SCORE_MAXIMUMS>;

type TentsTimeDeltaInput = {
  elapsedMs: number;
  workload: TentsSolveWorkload;
};

type TentsPlayScoreInput = TentsTimeDeltaInput & {
  removedTentCount: number;
};

export function calculateTentsSpeedFullScoreMs({
  treeCount,
}: TentsSolveWorkload): number {
  return (
    TENTS_SPEED_INITIAL_RECOGNITION_MS +
    Math.max(0, treeCount) * TENTS_SPEED_PER_TREE_MS
  );
}

export function calculateTentsSpeedScoreRule(
  workload: TentsSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateTentsSpeedFullScoreMs(workload),
    TENTS_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateTentsTimeDeltaMs({
  elapsedMs,
  workload,
}: TentsTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateTentsSpeedScoreRule(workload),
  );
}

export function calculateTentsPlayScore({
  elapsedMs,
  removedTentCount,
  workload,
}: TentsPlayScoreInput): TentsPlayScore {
  const accuracy = subtractWithFloor(
    TENTS_SCORE_MAXIMUMS.accuracy,
    removedTentCount * TENTS_REMOVED_TENT_PENALTY,
  );
  const speed = calculateSpeedScore(
    TENTS_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateTentsSpeedScoreRule(workload),
  );

  return sumPlayScore({ accuracy, speed });
}
