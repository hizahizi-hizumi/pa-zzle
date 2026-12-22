import type { LightUpSolveWorkload } from "@/games/light-up/problem/problem";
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

export const LIGHT_UP_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

// 押し間違いを1、2回直しても、評価段階が `great` にとどまる値にする。
export const LIGHT_UP_REMOVED_BULB_PENALTY = 5;

export const LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const LIGHT_UP_SPEED_PER_WHITE_CELL_MS = 2_000;
export const LIGHT_UP_SPEED_PER_BASIC_ROUND_MS = 3_000;
export const LIGHT_UP_SPEED_PER_SINGLE_LOOKAHEAD_MS = 15_000;
export const LIGHT_UP_SPEED_PER_CHAIN_LOOKAHEAD_MS = 25_000;

export const LIGHT_UP_SPEED_ZERO_SCORE_RATIO = 2;

export type LightUpPlayScore = PlayScore<keyof typeof LIGHT_UP_SCORE_MAXIMUMS>;

type LightUpTimeDeltaInput = {
  elapsedMs: number;
  workload: LightUpSolveWorkload;
};

type LightUpPlayScoreInput = LightUpTimeDeltaInput & {
  removedBulbCount: number;
};

export function calculateLightUpSpeedFullScoreMs({
  whiteCellCount,
  basicRoundCount,
  singleLookaheadStallCount,
  chainStallCount,
}: LightUpSolveWorkload): number {
  return (
    LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS +
    Math.max(0, whiteCellCount) * LIGHT_UP_SPEED_PER_WHITE_CELL_MS +
    Math.max(0, basicRoundCount) * LIGHT_UP_SPEED_PER_BASIC_ROUND_MS +
    Math.max(0, singleLookaheadStallCount) *
      LIGHT_UP_SPEED_PER_SINGLE_LOOKAHEAD_MS +
    Math.max(0, chainStallCount) * LIGHT_UP_SPEED_PER_CHAIN_LOOKAHEAD_MS
  );
}

export function calculateLightUpSpeedScoreRule(
  workload: LightUpSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateLightUpSpeedFullScoreMs(workload),
    LIGHT_UP_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateLightUpTimeDeltaMs({
  elapsedMs,
  workload,
}: LightUpTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateLightUpSpeedScoreRule(workload),
  );
}

export function calculateLightUpPlayScore({
  elapsedMs,
  removedBulbCount,
  workload,
}: LightUpPlayScoreInput): LightUpPlayScore {
  const accuracy = subtractWithFloor(
    LIGHT_UP_SCORE_MAXIMUMS.accuracy,
    removedBulbCount * LIGHT_UP_REMOVED_BULB_PENALTY,
  );

  const speed = calculateSpeedScore(
    LIGHT_UP_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateLightUpSpeedScoreRule(workload),
  );

  return sumPlayScore({ accuracy, speed });
}
