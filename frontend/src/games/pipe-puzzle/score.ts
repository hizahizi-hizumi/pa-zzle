import type { PipePuzzleSolveWorkload } from "@/games/pipe-puzzle/problem/problem";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const PIPE_PUZZLE_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const PIPE_PUZZLE_SPEED_INITIAL_RECOGNITION_MS = 15_000;
export const PIPE_PUZZLE_SPEED_PER_REQUIRED_TURN_MS = 1_200;
export const PIPE_PUZZLE_SPEED_PER_TRIAL_PIPE_MS = 4_000;
export const PIPE_PUZZLE_SPEED_ZERO_SCORE_RATIO = 3;

export type PipePuzzlePlayScore = PlayScore<
  keyof typeof PIPE_PUZZLE_SCORE_MAXIMUMS
>;

type PipePuzzlePlayScoreInput = {
  elapsedMs: number;
  workload: PipePuzzleSolveWorkload;
};

export function calculatePipePuzzleSpeedScoreRule({
  requiredTurnCount,
  trialPipeCount,
}: PipePuzzleSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    PIPE_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
      requiredTurnCount * PIPE_PUZZLE_SPEED_PER_REQUIRED_TURN_MS +
      trialPipeCount * PIPE_PUZZLE_SPEED_PER_TRIAL_PIPE_MS,
    PIPE_PUZZLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculatePipePuzzleTimeDeltaMs({
  elapsedMs,
  workload,
}: PipePuzzlePlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculatePipePuzzleSpeedScoreRule(workload),
  );
}

export function calculatePipePuzzlePlayScore({
  elapsedMs,
  workload,
}: PipePuzzlePlayScoreInput): PipePuzzlePlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      PIPE_PUZZLE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculatePipePuzzleSpeedScoreRule(workload),
    ),
  });
}
