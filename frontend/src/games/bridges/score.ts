import type { BridgesSolveWorkload } from "@/games/bridges/problem/workload";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const BRIDGES_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const BRIDGES_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const BRIDGES_SPEED_PER_ISLAND_MS = 1_000;
export const BRIDGES_SPEED_PER_BRIDGE_MS = 1_500;
export const BRIDGES_SPEED_PER_COUNT_ROUND_MS = 15_000;
export const BRIDGES_SPEED_PER_CONNECTIVITY_ROUND_MS = 40_000;
export const BRIDGES_SPEED_PER_CROSSING_BLOCK_MS = 4_000;
export const BRIDGES_SPEED_PER_LOOKAHEAD_ROUND_MS = 110_000;
export const BRIDGES_SPEED_PER_UNDECIDED_EDGE_MS = 1_000;

export const BRIDGES_SPEED_BASE_ZERO_SCORE_RATIO = 3;
export const BRIDGES_SPEED_READING_ZERO_SCORE_RATIO = 3;

export const BRIDGES_SPEED_ZERO_SCORE_RATIO_RANGE = {
  min: BRIDGES_SPEED_BASE_ZERO_SCORE_RATIO,
  max:
    BRIDGES_SPEED_BASE_ZERO_SCORE_RATIO +
    BRIDGES_SPEED_READING_ZERO_SCORE_RATIO,
} as const;

export type BridgesPlayScore = PlayScore<keyof typeof BRIDGES_SCORE_MAXIMUMS>;

type BridgesPlayScoreInput = {
  elapsedMs: number;
  workload: BridgesSolveWorkload;
};

function calculateReadingMs({
  countRoundCount,
  connectivityRoundCount,
  countReasoningUndecidedEdgeCount,
  lookaheadRoundCount = 0,
  crossingBlockCount = 0,
}: BridgesSolveWorkload): number {
  return (
    Math.max(0, countRoundCount) * BRIDGES_SPEED_PER_COUNT_ROUND_MS +
    Math.max(0, connectivityRoundCount) *
      BRIDGES_SPEED_PER_CONNECTIVITY_ROUND_MS +
    Math.max(0, crossingBlockCount) * BRIDGES_SPEED_PER_CROSSING_BLOCK_MS +
    Math.max(0, lookaheadRoundCount) * BRIDGES_SPEED_PER_LOOKAHEAD_ROUND_MS +
    Math.max(0, countReasoningUndecidedEdgeCount) *
      BRIDGES_SPEED_PER_UNDECIDED_EDGE_MS
  );
}

export function calculateBridgesSpeedFullScoreMs(
  workload: BridgesSolveWorkload,
): number {
  return (
    BRIDGES_SPEED_INITIAL_RECOGNITION_MS +
    Math.max(0, workload.islandCount) * BRIDGES_SPEED_PER_ISLAND_MS +
    Math.max(0, workload.bridgeCount) * BRIDGES_SPEED_PER_BRIDGE_MS +
    calculateReadingMs(workload)
  );
}

export function calculateBridgesZeroScoreRatio(
  workload: BridgesSolveWorkload,
): number {
  const readingShare =
    calculateReadingMs(workload) / calculateBridgesSpeedFullScoreMs(workload);
  return (
    Math.round(
      (BRIDGES_SPEED_BASE_ZERO_SCORE_RATIO +
        BRIDGES_SPEED_READING_ZERO_SCORE_RATIO * readingShare) *
        10,
    ) / 10
  );
}

export function calculateBridgesSpeedScoreRule(
  workload: BridgesSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateBridgesSpeedFullScoreMs(workload),
    calculateBridgesZeroScoreRatio(workload),
  );
}

export function calculateBridgesTimeDeltaMs({
  elapsedMs,
  workload,
}: BridgesPlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateBridgesSpeedScoreRule(workload),
  );
}

export function calculateBridgesPlayScore({
  elapsedMs,
  workload,
}: BridgesPlayScoreInput): BridgesPlayScore {
  const speed = calculateSpeedScore(
    BRIDGES_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateBridgesSpeedScoreRule(workload),
  );

  return sumPlayScore({ speed });
}
