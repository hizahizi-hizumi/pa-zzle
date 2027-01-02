import type { NumberPyramidSolveWorkload } from "@/games/number-pyramid/problem/problem";
import type { NumberPyramidSessionResult } from "@/games/number-pyramid/session/session";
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

export const NUMBER_PYRAMID_SCORE_MAXIMUMS = {
  speed: 70,
  accuracy: 30,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

// 速さが満点なら、入れ直しが2回までのプレイは上から2番目の評価段階に残り、3回からは残らない値にする。
export const NUMBER_PYRAMID_CORRECTION_PENALTY = 5;

// 読みの重さは、レベルではなく、読みの回数と当てはめる数で決める。いちばん難しい問題では、当てはめる数の項だけで基準時間の半分を超えることもある。
export const NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const NUMBER_PYRAMID_SPEED_PER_KEY_PRESS_MS = 1_000;
export const NUMBER_PYRAMID_SPEED_PER_SUM_MS = 5_000;
export const NUMBER_PYRAMID_SPEED_PER_READING_MS = 25_000;
export const NUMBER_PYRAMID_SPEED_PER_TRIED_NUMBER_MS = 2_000;
export const NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO = 3;

export type NumberPyramidPlayScore = PlayScore<
  keyof typeof NUMBER_PYRAMID_SCORE_MAXIMUMS
>;

type NumberPyramidPlayScoreInput = Pick<
  NumberPyramidSessionResult,
  "elapsedMs" | "correctionCount"
> & { workload: NumberPyramidSolveWorkload };

export function calculateNumberPyramidSpeedScoreRule({
  readingCount,
  triedCount,
  sumCount,
  keyPressCount,
}: NumberPyramidSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    NUMBER_PYRAMID_SPEED_INITIAL_RECOGNITION_MS +
      keyPressCount * NUMBER_PYRAMID_SPEED_PER_KEY_PRESS_MS +
      sumCount * NUMBER_PYRAMID_SPEED_PER_SUM_MS +
      readingCount * NUMBER_PYRAMID_SPEED_PER_READING_MS +
      triedCount * NUMBER_PYRAMID_SPEED_PER_TRIED_NUMBER_MS,
    NUMBER_PYRAMID_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateNumberPyramidTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<NumberPyramidPlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateNumberPyramidSpeedScoreRule(workload),
  );
}

export function calculateNumberPyramidPlayScore({
  elapsedMs,
  correctionCount,
  workload,
}: NumberPyramidPlayScoreInput): NumberPyramidPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      NUMBER_PYRAMID_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateNumberPyramidSpeedScoreRule(workload),
    ),
    accuracy: subtractWithFloor(
      NUMBER_PYRAMID_SCORE_MAXIMUMS.accuracy,
      correctionCount * NUMBER_PYRAMID_CORRECTION_PENALTY,
    ),
  });
}
