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
export const LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS = 10_000;
export const LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO = 3;

export type LightsOffPlayScore = PlayScore<
  keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS
>;

type LightsOffTimeDeltaInput = {
  elapsedMs: number;
  minimumPressCount: number;
};

type LightsOffExtraMarkInput = {
  markedCellCount: number;
  minimumPressCount: number;
};

type LightsOffPlayScoreInput = LightsOffTimeDeltaInput &
  LightsOffExtraMarkInput & { removedMarkCount: number };

export function calculateLightsOffSpeedScoreRule(
  minimumPressCount: number,
): SpeedScoreRule {
  return createSpeedScoreRule(
    LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS +
      minimumPressCount * LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
    LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateLightsOffTimeDeltaMs({
  elapsedMs,
  minimumPressCount,
}: LightsOffTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateLightsOffSpeedScoreRule(minimumPressCount),
  );
}

export function countLightsOffExtraMarks({
  markedCellCount,
  minimumPressCount,
}: LightsOffExtraMarkInput): number {
  return Math.max(0, markedCellCount - minimumPressCount);
}

export function calculateLightsOffPlayScore({
  elapsedMs,
  markedCellCount,
  removedMarkCount,
  minimumPressCount,
}: LightsOffPlayScoreInput): LightsOffPlayScore {
  const accuracy = subtractWithFloor(
    LIGHTS_OFF_SCORE_MAXIMUMS.accuracy,
    removedMarkCount * LIGHTS_OFF_REMOVED_MARK_PENALTY +
      countLightsOffExtraMarks({ markedCellCount, minimumPressCount }) *
        LIGHTS_OFF_EXTRA_MARK_PENALTY,
  );
  const speed = calculateSpeedScore(
    LIGHTS_OFF_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateLightsOffSpeedScoreRule(minimumPressCount),
  );

  return sumPlayScore({ accuracy, speed });
}
