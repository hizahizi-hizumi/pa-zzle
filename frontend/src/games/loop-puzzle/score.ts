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

export const LOOP_PUZZLE_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const LOOP_PUZZLE_SPEED_PER_LINE_MS = 1_500;
export const LOOP_PUZZLE_SPEED_PER_BASIC_STALL_MS = 6_000;
export const LOOP_PUZZLE_SPEED_PER_LOOKAHEAD_STALL_MS = 20_000;

export const LOOP_PUZZLE_SPEED_ZERO_SCORE_RATIO = 3;

export type LoopPuzzlePlayScore = PlayScore<
  keyof typeof LOOP_PUZZLE_SCORE_MAXIMUMS
>;

type LoopPuzzlePlayScoreInput = {
  elapsedMs: number;
  workload: LoopPuzzleSolveWorkload;
};

export function calculateLoopPuzzleSpeedFullScoreMs({
  lineCount,
  basicStallCount,
  lookaheadStallCount,
}: LoopPuzzleSolveWorkload): number {
  return (
    LOOP_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
    lineCount * LOOP_PUZZLE_SPEED_PER_LINE_MS +
    basicStallCount * LOOP_PUZZLE_SPEED_PER_BASIC_STALL_MS +
    lookaheadStallCount * LOOP_PUZZLE_SPEED_PER_LOOKAHEAD_STALL_MS
  );
}

export function calculateLoopPuzzleSpeedScoreRule(
  workload: LoopPuzzleSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateLoopPuzzleSpeedFullScoreMs(workload),
    LOOP_PUZZLE_SPEED_ZERO_SCORE_RATIO,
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
