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

export const LIGHT_UP_REMOVED_BULB_PENALTY = 5;

export const LIGHT_UP_RESTART_PENALTY = 15;

export const LIGHT_UP_UNDO_PENALTY = 2;

export const LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const LIGHT_UP_SPEED_PER_WHITE_CELL_MS = 3_000;

/** 速さが0点になる時間の、基準時間に対する倍率。 */
export const LIGHT_UP_SPEED_ZERO_SCORE_RATIO = 2;

export type LightUpPlayScore = PlayScore<keyof typeof LIGHT_UP_SCORE_MAXIMUMS>;

type LightUpTimeDeltaInput = {
  elapsedMs: number;
  workload: LightUpSolveWorkload;
};

type LightUpPlayScoreInput = LightUpTimeDeltaInput & {
  removedBulbCount: number;
  restartCount: number;
  undoCount: number;
};

export function calculateLightUpSpeedFullScoreMs({
  whiteCellCount,
}: LightUpSolveWorkload): number {
  return (
    LIGHT_UP_SPEED_INITIAL_RECOGNITION_MS +
    Math.max(0, whiteCellCount) * LIGHT_UP_SPEED_PER_WHITE_CELL_MS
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

/** 正確さは、電球を外した回数・盤面を戻した回数・待ったの回数に応じて減点する。答えとの照合は使わない。 */
export function calculateLightUpPlayScore({
  elapsedMs,
  removedBulbCount,
  restartCount,
  undoCount,
  workload,
}: LightUpPlayScoreInput): LightUpPlayScore {
  const accuracy = subtractWithFloor(
    LIGHT_UP_SCORE_MAXIMUMS.accuracy,
    removedBulbCount * LIGHT_UP_REMOVED_BULB_PENALTY +
      restartCount * LIGHT_UP_RESTART_PENALTY +
      undoCount * LIGHT_UP_UNDO_PENALTY,
  );

  const speed = calculateSpeedScore(
    LIGHT_UP_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateLightUpSpeedScoreRule(workload),
  );

  return sumPlayScore({ accuracy, speed });
}
