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

const INITIAL_RECOGNITION_MS = 8_000;
// 1押し0.75秒（24ゲーム成績評価§5）。
const PRESS_MS = 750;
/** 途中の答えが出ないので、24以外だった式の後ろの半分を1回書き直す分を見込む。 */
const REWRITTEN_TOKEN_COUNT = 5;
// 最初の計算を1つ思い浮かべ、その答えを覚えたまま、残り3つで24にできるかを見る時間。意外な数を通る問題ほど、見ても気づきにくい。
const THINKING_MS_PER_FIRST_CALCULATION = 3_000;
/** 段5 は、段4 からの思いつきにくさの開きが、ほかの段どうしより大きい。 */
const thinkingWeights = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 7,
} as const satisfies Record<Make24SolveWorkload["formStage"], number>;
export const MAKE_24_SPEED_ZERO_SCORE_RATIO = 5;
/** 採点内訳は時間を0.1秒まで見せる。見えている基準時間と、その倍の0点の時間を食い違わせない。 */
const FULL_SCORE_TIME_STEP_MS = 100;

export type Make24PlayScore = PlayScore<keyof typeof MAKE_24_SCORE_MAXIMUMS>;

type Make24PlayScoreInput = {
  elapsedMs: number;
  workload: Make24SolveWorkload;
};

function calculateSpeedFullScoreMs({
  formStage,
  averageFirstCalculationMisses,
  writtenTokenCount,
}: Make24SolveWorkload): number {
  const writingMs = (writtenTokenCount + REWRITTEN_TOKEN_COUNT) * PRESS_MS;
  const thinkingMs =
    (averageFirstCalculationMisses + 1) *
    thinkingWeights[formStage] *
    THINKING_MS_PER_FIRST_CALCULATION;
  const fullScoreMs = INITIAL_RECOGNITION_MS + writingMs + thinkingMs;
  return (
    Math.round(fullScoreMs / FULL_SCORE_TIME_STEP_MS) * FULL_SCORE_TIME_STEP_MS
  );
}

export function calculateMake24SpeedScoreRule(
  workload: Make24SolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateSpeedFullScoreMs(workload),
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
