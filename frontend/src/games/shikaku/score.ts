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
import type { ShikakuSolveWorkload } from "@/games/shikaku/problem/problem";

export const SHIKAKU_SCORE_MAXIMUMS = {
  speed: 70,
  accuracy: 30,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

// 斜めの引き損ねが決まりに合ってしまうことがあるので、1、2回では評価段階が `great` にとどまる値にする。
export const SHIKAKU_MISPLACED_RECTANGLE_PENALTY = 3;

export const SHIKAKU_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const SHIKAKU_SPEED_PER_CELL_MS = 1_000;
export const SHIKAKU_SPEED_PER_CLUE_MS = 4_000;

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
  cellCount,
  clueCount,
}: ShikakuSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    SHIKAKU_SPEED_INITIAL_RECOGNITION_MS +
      cellCount * SHIKAKU_SPEED_PER_CELL_MS +
      clueCount * SHIKAKU_SPEED_PER_CLUE_MS,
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

export function calculateShikakuPlayScore({
  elapsedMs,
  misplacedRectangleCount,
  workload,
}: ShikakuPlayScoreInput): ShikakuPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      SHIKAKU_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateShikakuSpeedScoreRule(workload),
    ),
    accuracy: subtractWithFloor(
      SHIKAKU_SCORE_MAXIMUMS.accuracy,
      misplacedRectangleCount * SHIKAKU_MISPLACED_RECTANGLE_PENALTY,
    ),
  });
}
