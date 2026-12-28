import type { LightsOffReadingWorkload } from "@/games/lights-off/problem/problem";
import type { LightsOffSessionResult } from "@/games/lights-off/session/session";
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

export const LIGHTS_OFF_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

// 読み違いを1、2回直しても、評価段階が `great` にとどまる値にする。
export const LIGHTS_OFF_REMOVED_MARK_PENALTY = 5;
export const LIGHTS_OFF_EXTRA_MARK_PENALTY = 5;

export const LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS = 2_000;
export const LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS = 6_000;
export const LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO = 3;

export type LightsOffPlayScore = PlayScore<
  keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS
>;

/** 基準時間を決める問題の量。`imaginedPressCount` は、読み切るまでに頭の中で押して確かめるマスの数。 */
export type LightsOffScoredWorkload = {
  minimumPressCount: number;
  imaginedPressCount: number;
};

export function getLightsOffScoredWorkload(
  minimumPressCount: number,
  { totalCost }: Pick<LightsOffReadingWorkload, "totalCost">,
): LightsOffScoredWorkload {
  return { minimumPressCount, imaginedPressCount: totalCost };
}

type LightsOffPlayScoreInput = Pick<
  LightsOffSessionResult,
  "elapsedMs" | "markedCellCount" | "removedMarkCount"
> & { workload: LightsOffScoredWorkload };

export function calculateLightsOffSpeedScoreRule({
  minimumPressCount,
  imaginedPressCount,
}: LightsOffScoredWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS +
      minimumPressCount * LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS +
      imaginedPressCount * LIGHTS_OFF_SPEED_PER_IMAGINED_PRESS_MS,
    LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateLightsOffTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<LightsOffPlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateLightsOffSpeedScoreRule(workload),
  );
}

export function countLightsOffExtraMarks({
  markedCellCount,
  workload,
}: Pick<LightsOffPlayScoreInput, "markedCellCount" | "workload">): number {
  return Math.max(0, markedCellCount - workload.minimumPressCount);
}

export function calculateLightsOffPlayScore({
  elapsedMs,
  markedCellCount,
  removedMarkCount,
  workload,
}: LightsOffPlayScoreInput): LightsOffPlayScore {
  return sumPlayScore({
    accuracy: subtractWithFloor(
      LIGHTS_OFF_SCORE_MAXIMUMS.accuracy,
      removedMarkCount * LIGHTS_OFF_REMOVED_MARK_PENALTY +
        countLightsOffExtraMarks({ markedCellCount, workload }) *
          LIGHTS_OFF_EXTRA_MARK_PENALTY,
    ),
    speed: calculateSpeedScore(
      LIGHTS_OFF_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateLightsOffSpeedScoreRule(workload),
    ),
  });
}
