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

// 後で気づいた押し間違いを1、2個直しても、評価段階が `great` にとどまる値にする。
export const TENTS_REMOVED_TENT_PENALTY = 5;
export const TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY = 1;

export const TENTS_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const TENTS_SPEED_PER_TREE_MS = 5_000;
export const TENTS_SPEED_PER_BASIC_ROUND_MS = 3_000;
export const TENTS_SPEED_PER_TREESIDE_STALL_MS = 15_000;
export const TENTS_SPEED_PER_COMBINING_STALL_MS = 25_000;

export const TENTS_SPEED_ZERO_SCORE_RATIO = 2;

export type TentsPlayScore = PlayScore<keyof typeof TENTS_SCORE_MAXIMUMS>;

type TentsTimeDeltaInput = {
  elapsedMs: number;
  workload: TentsSolveWorkload;
};

type TentsPlayScoreInput = TentsTimeDeltaInput & {
  removedTentCount: number;
  alreadyPitchedRemovedTentCount: number;
};

/** 手詰まりのうち、数字と木の本数を合わせずに、木のまわりを読んで進む所の数。 */
export function countTentsTreesideStalls({
  stallCount,
  combiningStallCount,
}: TentsSolveWorkload): number {
  return stallCount - combiningStallCount;
}

export function calculateTentsSpeedFullScoreMs(
  workload: TentsSolveWorkload,
): number {
  return (
    TENTS_SPEED_INITIAL_RECOGNITION_MS +
    workload.treeCount * TENTS_SPEED_PER_TREE_MS +
    workload.basicRoundCount * TENTS_SPEED_PER_BASIC_ROUND_MS +
    countTentsTreesideStalls(workload) * TENTS_SPEED_PER_TREESIDE_STALL_MS +
    workload.combiningStallCount * TENTS_SPEED_PER_COMBINING_STALL_MS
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
  alreadyPitchedRemovedTentCount,
  workload,
}: TentsPlayScoreInput): TentsPlayScore {
  const accuracy = subtractWithFloor(
    TENTS_SCORE_MAXIMUMS.accuracy,
    (removedTentCount - alreadyPitchedRemovedTentCount) *
      TENTS_REMOVED_TENT_PENALTY +
      alreadyPitchedRemovedTentCount *
        TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY,
  );
  const speed = calculateSpeedScore(
    TENTS_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateTentsSpeedScoreRule(workload),
  );

  return sumPlayScore({ accuracy, speed });
}
