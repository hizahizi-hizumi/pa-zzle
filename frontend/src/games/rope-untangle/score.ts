import type { RopeUntangleSessionResult } from "@/games/rope-untangle/session/session";
import {
  calculateLinearScore,
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const ROPE_UNTANGLE_SCORE_MAXIMUMS = {
  efficiency: 70,
  speed: 30,
} as const satisfies ScoreMaximums<"efficiency" | "speed">;

/** 余分な手がこの数のとき、効率の点は満点の半分になる。 */
export const ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES = 12;

export const ROPE_UNTANGLE_SPEED_READING_MS = 15_000;
export const ROPE_UNTANGLE_SPEED_PER_MINIMUM_MOVE_MS = 15_000;
export const ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO = 3;

export type RopeUntanglePlayScore = PlayScore<
  keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS
>;

/** 評価の元になる問題の量。 */
export type RopeUntangleScoredWorkload = {
  minimumMoveCount: number;
};

type RopeUntangleTimeInput = Pick<RopeUntangleSessionResult, "elapsedMs"> & {
  workload: RopeUntangleScoredWorkload;
};

type RopeUntangleMoveInput = Pick<RopeUntangleSessionResult, "moveCount"> & {
  workload: RopeUntangleScoredWorkload;
};

export function calculateRopeUntangleSpeedScoreRule({
  minimumMoveCount,
}: RopeUntangleScoredWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    ROPE_UNTANGLE_SPEED_READING_MS +
      minimumMoveCount * ROPE_UNTANGLE_SPEED_PER_MINIMUM_MOVE_MS,
    ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateRopeUntangleTimeDeltaMs({
  elapsedMs,
  workload,
}: RopeUntangleTimeInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateRopeUntangleSpeedScoreRule(workload),
  );
}

export function countRopeUntangleExtraMoves({
  moveCount,
  workload,
}: RopeUntangleMoveInput): number {
  return moveCount - workload.minimumMoveCount;
}

// 上のレベルでは余分な手が十数手になることが珍しくない。1手ごとに同じ点を引くと、数手の差か十数手の差のどちらかが点に出ない。
function calculateEfficiencyScore(input: RopeUntangleMoveInput): number {
  return calculateLinearScore(
    ROPE_UNTANGLE_SCORE_MAXIMUMS.efficiency,
    ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES /
      (ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES +
        countRopeUntangleExtraMoves(input)),
  );
}

export function calculateRopeUntanglePlayScore({
  elapsedMs,
  moveCount,
  workload,
}: RopeUntangleTimeInput & RopeUntangleMoveInput): RopeUntanglePlayScore {
  return sumPlayScore({
    efficiency: calculateEfficiencyScore({ moveCount, workload }),
    speed: calculateSpeedScore(
      ROPE_UNTANGLE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateRopeUntangleSpeedScoreRule(workload),
    ),
  });
}
