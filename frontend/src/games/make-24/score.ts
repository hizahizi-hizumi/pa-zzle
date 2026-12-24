import type { Make24SolveWorkload } from "@/games/make-24/problem/problem";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const MAKE_24_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const MAKE_24_SPEED_INITIAL_RECOGNITION_MS = 8_000;
// 数・記号・数を3回押す時間（1押し0.75秒。24ゲーム成績評価§5）。
export const MAKE_24_SPEED_OPERATION_MS = 6_750;
// 最初の計算を1つ思い浮かべて、残り3つで24にできるかを見る時間。意外な数を通る問題ほど、見ても気づきにくい。
export const MAKE_24_SPEED_PER_FIRST_CALCULATION_AND_STAGE_MS = 2_500;
export const MAKE_24_SPEED_ZERO_SCORE_RATIO = 5;
/** 採点内訳は時間を0.1秒まで見せる。見えている基準時間と、その倍の0点の時間を食い違わせない。 */
const FULL_SCORE_TIME_STEP_MS = 100;

export type Make24PlayScore = PlayScore<keyof typeof MAKE_24_SCORE_MAXIMUMS>;

type Make24PlayScoreInput = {
  elapsedMs: number;
  workload: Make24SolveWorkload;
};

export function calculateMake24SpeedFullScoreMs({
  formStage,
  averageFirstCalculationMisses,
}: Make24SolveWorkload): number {
  const triedFirstCalculationCount = averageFirstCalculationMisses + 1;
  const thinkingMs =
    triedFirstCalculationCount *
    formStage *
    MAKE_24_SPEED_PER_FIRST_CALCULATION_AND_STAGE_MS;
  const fullScoreMs =
    MAKE_24_SPEED_INITIAL_RECOGNITION_MS +
    MAKE_24_SPEED_OPERATION_MS +
    thinkingMs;
  return (
    Math.round(fullScoreMs / FULL_SCORE_TIME_STEP_MS) * FULL_SCORE_TIME_STEP_MS
  );
}

export function calculateMake24SpeedScoreRule(
  workload: Make24SolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateMake24SpeedFullScoreMs(workload),
    MAKE_24_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateMake24TimeDeltaMs({
  elapsedMs,
  workload,
}: Make24PlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateMake24SpeedScoreRule(workload),
  );
}

export function calculateMake24PlayScore({
  elapsedMs,
  workload,
}: Make24PlayScoreInput): Make24PlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      MAKE_24_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateMake24SpeedScoreRule(workload),
    ),
  });
}
