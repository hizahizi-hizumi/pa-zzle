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

/** 読んで確かめてから電球を置き、外さないことを主に、迷わず速く解くことを従にする。 */
export const LIGHT_UP_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

/** 1個なら 95点、2個でも 90点で、押し間違いを1、2回直しても評価段階が `great` にとどまる。 */
export const LIGHT_UP_REMOVED_BULB_PENALTY = 5;

export const LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const LIGHT_UP_SPEED_PER_WHITE_CELL_MS = 2_000;
export const LIGHT_UP_SPEED_PER_BASIC_ROUND_MS = 3_000;
export const LIGHT_UP_SPEED_PER_SINGLE_LOOKAHEAD_MS = 15_000;
export const LIGHT_UP_SPEED_PER_CHAIN_LOOKAHEAD_MS = 25_000;

/** 速さが0点になる時間の、基準時間に対する倍率。 */
export const LIGHT_UP_SPEED_ZERO_SCORE_RATIO = 2;

export type LightUpPlayScore = PlayScore<keyof typeof LIGHT_UP_SCORE_MAXIMUMS>;

type LightUpTimeDeltaInput = {
  elapsedMs: number;
  workload: LightUpSolveWorkload;
};

type LightUpPlayScoreInput = LightUpTimeDeltaInput & {
  removedBulbCount: number;
};

/** 盤面把握に、白いマスを照らす手間、探し直す回数、1手先と2手先以上を読む回数に応じた時間を足す。 */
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

/** 基準時間に対するクリア時間の差。負なら基準より速い。 */
export function calculateLightUpTimeDeltaMs({
  elapsedMs,
  workload,
}: LightUpTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateLightUpSpeedScoreRule(workload),
  );
}

/**
 * 正確さは外した電球の数だけで減点する。待ったと盤面を戻すで消した電球も外した電球に入るので、
 * 待ったと盤面を戻すの回数そのものは減点しない。答えとの照合は使わない。
 */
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
