import type { LoopPuzzleSolveWorkload } from "@/games/loop-puzzle/problem/problem";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const LOOP_PUZZLE_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const LOOP_PUZZLE_SPEED_INITIAL_RECOGNITION_MS = 20_000;
export const LOOP_PUZZLE_SPEED_PER_LINE_MS = 1_500;
export const LOOP_PUZZLE_SPEED_PER_BASIC_STALL_MS = 6_000;
export const LOOP_PUZZLE_SPEED_PER_LOOKAHEAD_STALL_MS = 20_000;

export const LOOP_PUZZLE_SPEED_BASE_ZERO_SCORE_RATIO = 3;
export const LOOP_PUZZLE_SPEED_READING_ZERO_SCORE_RATIO = 3;

export const LOOP_PUZZLE_SPEED_ZERO_SCORE_RATIO_RANGE = {
  min: LOOP_PUZZLE_SPEED_BASE_ZERO_SCORE_RATIO,
  max:
    LOOP_PUZZLE_SPEED_BASE_ZERO_SCORE_RATIO +
    LOOP_PUZZLE_SPEED_READING_ZERO_SCORE_RATIO,
} as const;

export type LoopPuzzlePlayScore = PlayScore<
  keyof typeof LOOP_PUZZLE_SCORE_MAXIMUMS
>;

type LoopPuzzlePlayScoreInput = {
  elapsedMs: number;
  workload: LoopPuzzleSolveWorkload;
};

/** 数字と点の読みが止まった所で、次の手がかりを探して読む時間。 */
function calculateStallReadingMs({
  basicStallCount,
  lookaheadStallCount,
}: LoopPuzzleSolveWorkload): number {
  return (
    basicStallCount * LOOP_PUZZLE_SPEED_PER_BASIC_STALL_MS +
    lookaheadStallCount * LOOP_PUZZLE_SPEED_PER_LOOKAHEAD_STALL_MS
  );
}

export function calculateLoopPuzzleSpeedFullScoreMs(
  workload: LoopPuzzleSolveWorkload,
): number {
  return (
    LOOP_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
    workload.lineCount * LOOP_PUZZLE_SPEED_PER_LINE_MS +
    calculateStallReadingMs(workload)
  );
}

/** 止まった所を読む時間は人によるぶれが大きいので、その割合が大きい問題ほど、点が0になるまでの幅を広げる。 */
function calculateZeroScoreRatio(workload: LoopPuzzleSolveWorkload): number {
  const readingShare =
    calculateStallReadingMs(workload) /
    calculateLoopPuzzleSpeedFullScoreMs(workload);
  return (
    Math.round(
      (LOOP_PUZZLE_SPEED_BASE_ZERO_SCORE_RATIO +
        LOOP_PUZZLE_SPEED_READING_ZERO_SCORE_RATIO * readingShare) *
        10,
    ) / 10
  );
}

export function calculateLoopPuzzleSpeedScoreRule(
  workload: LoopPuzzleSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateLoopPuzzleSpeedFullScoreMs(workload),
    calculateZeroScoreRatio(workload),
  );
}

export function calculateLoopPuzzleTimeDeltaMs({
  elapsedMs,
  workload,
}: LoopPuzzlePlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateLoopPuzzleSpeedScoreRule(workload),
  );
}

export function calculateLoopPuzzlePlayScore({
  elapsedMs,
  workload,
}: LoopPuzzlePlayScoreInput): LoopPuzzlePlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      LOOP_PUZZLE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateLoopPuzzleSpeedScoreRule(workload),
    ),
  });
}
