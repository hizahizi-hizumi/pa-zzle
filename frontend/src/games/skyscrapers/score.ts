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
import type { SkyscrapersSolveWorkload } from "@/games/skyscrapers/problem/problem";

export const SKYSCRAPERS_SCORE_MAXIMUMS = {
  speed: 75,
  accuracy: 25,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

// 1回の読み違いで何棟も続けて建て直しても、速さの点が主に残る値にする。
export const SKYSCRAPERS_RETRACTION_PENALTY = 2;

export const SKYSCRAPERS_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const SKYSCRAPERS_SPEED_PER_BUILDING_MS = 3_000;
export const SKYSCRAPERS_SPEED_PER_LIGHT_STALL_MS = 8_000;
export const SKYSCRAPERS_SPEED_PER_HEAVY_STALL_MS = 25_000;
export const SKYSCRAPERS_SPEED_PER_CROSS_CHECK_MS = 8_000;
export const SKYSCRAPERS_SPEED_ZERO_SCORE_RATIO = 2;

export type SkyscrapersPlayScore = PlayScore<
  keyof typeof SKYSCRAPERS_SCORE_MAXIMUMS
>;

type SkyscrapersTimeDeltaInput = {
  elapsedMs: number;
  workload: SkyscrapersSolveWorkload;
};

type SkyscrapersPlayScoreInput = SkyscrapersTimeDeltaInput & {
  retractionCount: number;
};

export function calculateSkyscrapersSpeedFullScoreMs({
  buildingCount,
  lightStallCount,
  heavyStallCount,
  crossCheckCount,
}: SkyscrapersSolveWorkload): number {
  return (
    SKYSCRAPERS_SPEED_INITIAL_RECOGNITION_MS +
    buildingCount * SKYSCRAPERS_SPEED_PER_BUILDING_MS +
    lightStallCount * SKYSCRAPERS_SPEED_PER_LIGHT_STALL_MS +
    heavyStallCount * SKYSCRAPERS_SPEED_PER_HEAVY_STALL_MS +
    crossCheckCount * SKYSCRAPERS_SPEED_PER_CROSS_CHECK_MS
  );
}

export function calculateSkyscrapersSpeedScoreRule(
  workload: SkyscrapersSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateSkyscrapersSpeedFullScoreMs(workload),
    SKYSCRAPERS_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateSkyscrapersTimeDeltaMs({
  elapsedMs,
  workload,
}: SkyscrapersTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateSkyscrapersSpeedScoreRule(workload),
  );
}

export function calculateSkyscrapersPlayScore({
  elapsedMs,
  retractionCount,
  workload,
}: SkyscrapersPlayScoreInput): SkyscrapersPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      SKYSCRAPERS_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateSkyscrapersSpeedScoreRule(workload),
    ),
    accuracy: subtractWithFloor(
      SKYSCRAPERS_SCORE_MAXIMUMS.accuracy,
      retractionCount * SKYSCRAPERS_RETRACTION_PENALTY,
    ),
  });
}
