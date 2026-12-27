import type { NurikabeSolveWorkload } from "@/games/nurikabe/problem/problem";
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

export const NURIKABE_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

export const NURIKABE_SEA_ERASURE_PENALTY = 5;

export const NURIKABE_SPEED_INITIAL_RECOGNITION_MS = 15_000;
export const NURIKABE_SPEED_PER_SEA_CELL_MS = 2_000;
export const NURIKABE_SPEED_PER_ROUND_MS = 2_000;
export const NURIKABE_SPEED_PER_HARD_ROUND_MS = 6_000;

export const NURIKABE_SPEED_ZERO_SCORE_RATIO = 2;

export type NurikabePlayScore = PlayScore<keyof typeof NURIKABE_SCORE_MAXIMUMS>;

type NurikabeTimeDeltaInput = {
  elapsedMs: number;
  workload: NurikabeSolveWorkload;
};

type NurikabePlayScoreInput = NurikabeTimeDeltaInput & {
  seaErasureCount: number;
};

function calculateNurikabeSpeedFullScoreMs({
  seaCellCount,
  roundCount,
  hardRoundCount,
}: NurikabeSolveWorkload): number {
  return (
    NURIKABE_SPEED_INITIAL_RECOGNITION_MS +
    Math.max(0, seaCellCount) * NURIKABE_SPEED_PER_SEA_CELL_MS +
    Math.max(0, roundCount) * NURIKABE_SPEED_PER_ROUND_MS +
    Math.max(0, hardRoundCount) * NURIKABE_SPEED_PER_HARD_ROUND_MS
  );
}

export function calculateNurikabeSpeedScoreRule(
  workload: NurikabeSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateNurikabeSpeedFullScoreMs(workload),
    NURIKABE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateNurikabeTimeDeltaMs({
  elapsedMs,
  workload,
}: NurikabeTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateNurikabeSpeedScoreRule(workload),
  );
}

export function calculateNurikabePlayScore({
  elapsedMs,
  seaErasureCount,
  workload,
}: NurikabePlayScoreInput): NurikabePlayScore {
  const accuracy = subtractWithFloor(
    NURIKABE_SCORE_MAXIMUMS.accuracy,
    seaErasureCount * NURIKABE_SEA_ERASURE_PENALTY,
  );

  const speed = calculateSpeedScore(
    NURIKABE_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateNurikabeSpeedScoreRule(workload),
  );

  return sumPlayScore({ accuracy, speed });
}

export const _private = { calculateNurikabeSpeedFullScoreMs };
