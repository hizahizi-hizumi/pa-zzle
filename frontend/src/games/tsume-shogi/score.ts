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
import type { TsumeShogiSolveWorkload } from "@/games/tsume-shogi/problem/problem";

export const TSUME_SHOGI_SCORE_MAXIMUMS = {
  accuracy: 20,
  speed: 80,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

export const TSUME_SHOGI_WRONG_CHECK_PENALTY = 5;

export const TSUME_SHOGI_SPEED_INITIAL_RECOGNITION_MS = 8_000;
export const TSUME_SHOGI_SPEED_PER_ATTACKER_MOVE_MS = 4_000;
export const TSUME_SHOGI_SPEED_PER_ROOT_CHECK_MS = 2_000;
export const TSUME_SHOGI_SPEED_PER_PLAUSIBLE_WRONG_MS = 4_000;
export const TSUME_SHOGI_SPEED_PER_DEEP_DECOY_MS = 6_000;
export const TSUME_SHOGI_SPEED_PLAUSIBLE_WRONG_LIMIT = 20;
export const TSUME_SHOGI_SPEED_DEEP_DECOY_LIMIT = 10;

export const TSUME_SHOGI_SPEED_ZERO_SCORE_RATIO = 3;

export type TsumeShogiPlayScore = PlayScore<
  keyof typeof TSUME_SHOGI_SCORE_MAXIMUMS
>;

type TsumeShogiPlayScoreInput = {
  elapsedMs: number;
  wrongCheckCount: number;
  workload: TsumeShogiSolveWorkload;
};

export function countTsumeShogiAttackerMoves(plies: number): number {
  return Math.ceil(Math.max(0, plies) / 2);
}

function calculateTsumeShogiSpeedFullScoreMs({
  plies,
  rootChecks,
  plausibleWrong,
  deepDecoyCount,
}: TsumeShogiSolveWorkload): number {
  return (
    TSUME_SHOGI_SPEED_INITIAL_RECOGNITION_MS +
    countTsumeShogiAttackerMoves(plies) *
      TSUME_SHOGI_SPEED_PER_ATTACKER_MOVE_MS +
    Math.max(0, rootChecks) * TSUME_SHOGI_SPEED_PER_ROOT_CHECK_MS +
    Math.min(
      Math.max(0, plausibleWrong),
      TSUME_SHOGI_SPEED_PLAUSIBLE_WRONG_LIMIT,
    ) *
      TSUME_SHOGI_SPEED_PER_PLAUSIBLE_WRONG_MS +
    Math.min(Math.max(0, deepDecoyCount), TSUME_SHOGI_SPEED_DEEP_DECOY_LIMIT) *
      TSUME_SHOGI_SPEED_PER_DEEP_DECOY_MS
  );
}

export function calculateTsumeShogiSpeedScoreRule(
  workload: TsumeShogiSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateTsumeShogiSpeedFullScoreMs(workload),
    TSUME_SHOGI_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateTsumeShogiTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<TsumeShogiPlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateTsumeShogiSpeedScoreRule(workload),
  );
}

export function countTsumeShogiWrongChecksToZeroAccuracy(): number {
  return Math.ceil(
    TSUME_SHOGI_SCORE_MAXIMUMS.accuracy / TSUME_SHOGI_WRONG_CHECK_PENALTY,
  );
}

export function calculateTsumeShogiPlayScore({
  elapsedMs,
  wrongCheckCount,
  workload,
}: TsumeShogiPlayScoreInput): TsumeShogiPlayScore {
  const accuracy = subtractWithFloor(
    TSUME_SHOGI_SCORE_MAXIMUMS.accuracy,
    Math.max(0, wrongCheckCount) * TSUME_SHOGI_WRONG_CHECK_PENALTY,
  );

  const speed = calculateSpeedScore(
    TSUME_SHOGI_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateTsumeShogiSpeedScoreRule(workload),
  );

  return sumPlayScore({ accuracy, speed });
}

export const _private = { calculateTsumeShogiSpeedFullScoreMs };
