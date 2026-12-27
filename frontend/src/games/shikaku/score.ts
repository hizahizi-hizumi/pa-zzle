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
import type { ShikakuSolveWorkload } from "@/games/shikaku/problem/problem";

export const SHIKAKU_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

export const SHIKAKU_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const SHIKAKU_SPEED_PER_CLUE_MS = 4_000;
export const SHIKAKU_SPEED_PER_BASIC_READING_MS = 5_000;
export const SHIKAKU_SPEED_PER_ONE_AHEAD_MS = 15_000;
export const SHIKAKU_SPEED_PER_DEEP_LOOKAHEAD_MS = 30_000;

export const SHIKAKU_SPEED_ZERO_SCORE_RATIO = 2;

export type ShikakuPlayScore = PlayScore<keyof typeof SHIKAKU_SCORE_MAXIMUMS>;

type ShikakuTimeDeltaInput = {
  elapsedMs: number;
  workload: ShikakuSolveWorkload;
};

type ShikakuPlayScoreInput = ShikakuTimeDeltaInput & {
  misplacedRectangleCount: number;
};

export function calculateShikakuSpeedScoreRule({
  clueCount,
  basicReadingCount,
  oneAheadCount,
  deepLookaheadCount,
}: ShikakuSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    SHIKAKU_SPEED_INITIAL_RECOGNITION_MS +
      clueCount * SHIKAKU_SPEED_PER_CLUE_MS +
      basicReadingCount * SHIKAKU_SPEED_PER_BASIC_READING_MS +
      oneAheadCount * SHIKAKU_SPEED_PER_ONE_AHEAD_MS +
      deepLookaheadCount * SHIKAKU_SPEED_PER_DEEP_LOOKAHEAD_MS,
    SHIKAKU_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateShikakuTimeDeltaMs({
  elapsedMs,
  workload,
}: ShikakuTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateShikakuSpeedScoreRule(workload),
  );
}

/**
 * 引いた合う四角のうち、クリアした盤面に残った割合で決める。
 * 1つの読み違いに続けて引いた四角はまとめて置き違いになるので、1つごとに同じ点を引くと、
 * 盤の上で試しながら解き切ったプレイの差が消える。
 */
export function calculateShikakuAccuracyScore(
  misplacedRectangleCount: number,
  clueCount: number,
): number {
  return calculateLinearScore(
    SHIKAKU_SCORE_MAXIMUMS.accuracy,
    clueCount / (clueCount + misplacedRectangleCount),
  );
}

export function calculateShikakuPlayScore({
  elapsedMs,
  misplacedRectangleCount,
  workload,
}: ShikakuPlayScoreInput): ShikakuPlayScore {
  return sumPlayScore({
    accuracy: calculateShikakuAccuracyScore(
      misplacedRectangleCount,
      workload.clueCount,
    ),
    speed: calculateSpeedScore(
      SHIKAKU_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateShikakuSpeedScoreRule(workload),
    ),
  });
}
