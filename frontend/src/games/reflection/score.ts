import type { ReflectionSolveWorkload } from "@/games/reflection/problem/problem";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const REFLECTION_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const REFLECTION_SPEED_PER_CLUE_MS = 500;
export const REFLECTION_SPEED_PER_PIECE_MS = 3_500;
export const REFLECTION_SPEED_PER_PROPAGATION_ROUND_MS = 1_250;
export const REFLECTION_SPEED_PER_ASSUMPTION_TEST_MS = 3_500;
export const REFLECTION_SPEED_ASSUMPTION_TEST_LIMIT = 10;
export const REFLECTION_SPEED_PER_TRIAL_MOVE_MS = 5_000;

export const REFLECTION_SPEED_ZERO_SCORE_RATIO = 3;

export type ReflectionPlayScore = PlayScore<
  keyof typeof REFLECTION_SCORE_MAXIMUMS
>;

type ReflectionPlayScoreInput = {
  elapsedMs: number;
  workload: ReflectionSolveWorkload;
};

export function calculateReflectionReadingMs({
  pieceCount,
  clueCount,
  propagationRoundCount,
  assumptionTestCount,
}: ReflectionSolveWorkload): number {
  return (
    Math.max(0, clueCount) * REFLECTION_SPEED_PER_CLUE_MS +
    Math.max(0, pieceCount) * REFLECTION_SPEED_PER_PIECE_MS +
    Math.max(0, propagationRoundCount) *
      REFLECTION_SPEED_PER_PROPAGATION_ROUND_MS +
    Math.min(
      Math.max(0, assumptionTestCount),
      REFLECTION_SPEED_ASSUMPTION_TEST_LIMIT,
    ) *
      REFLECTION_SPEED_PER_ASSUMPTION_TEST_MS
  );
}

export function calculateReflectionTrialMs({
  clueCount,
  trialMoveCount,
}: ReflectionSolveWorkload): number {
  return trialMoveCount === null
    ? Infinity
    : Math.max(0, clueCount) * REFLECTION_SPEED_PER_CLUE_MS +
        Math.max(0, trialMoveCount) * REFLECTION_SPEED_PER_TRIAL_MOVE_MS;
}

function calculateReflectionSpeedFullScoreMs(
  workload: ReflectionSolveWorkload,
): number {
  const readingMs = calculateReflectionReadingMs(workload);
  return (
    (readingMs + Math.min(readingMs, calculateReflectionTrialMs(workload))) / 2
  );
}

export function calculateReflectionSpeedScoreRule(
  workload: ReflectionSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateReflectionSpeedFullScoreMs(workload),
    REFLECTION_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateReflectionTimeDeltaMs({
  elapsedMs,
  workload,
}: ReflectionPlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateReflectionSpeedScoreRule(workload),
  );
}

export function calculateReflectionPlayScore({
  elapsedMs,
  workload,
}: ReflectionPlayScoreInput): ReflectionPlayScore {
  const speed = calculateSpeedScore(
    REFLECTION_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateReflectionSpeedScoreRule(workload),
  );

  return sumPlayScore({ speed });
}

export const _private = { calculateReflectionSpeedFullScoreMs };
