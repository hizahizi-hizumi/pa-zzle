import type { PackingPuzzleWorkload } from "@/games/packing-puzzle/problem/workload";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const PACKING_PUZZLE_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const PACKING_PUZZLE_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const PACKING_PUZZLE_SPEED_PER_PIECE_MS = 10_000;
export const PACKING_PUZZLE_SPEED_PER_ROTATION_MS = 500;

export const PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO = 3;

export type PackingPuzzlePlayScore = PlayScore<
  keyof typeof PACKING_PUZZLE_SCORE_MAXIMUMS
>;

type PackingPuzzlePlayScoreInput = {
  elapsedMs: number;
  workload: PackingPuzzleWorkload;
};

export function calculatePackingPuzzleSpeedScoreRule({
  pieceCount,
  rotationCount,
}: PackingPuzzleWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    PACKING_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
      pieceCount * PACKING_PUZZLE_SPEED_PER_PIECE_MS +
      rotationCount * PACKING_PUZZLE_SPEED_PER_ROTATION_MS,
    PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculatePackingPuzzleTimeDeltaMs({
  elapsedMs,
  workload,
}: PackingPuzzlePlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculatePackingPuzzleSpeedScoreRule(workload),
  );
}

export function calculatePackingPuzzlePlayScore({
  elapsedMs,
  workload,
}: PackingPuzzlePlayScoreInput): PackingPuzzlePlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      PACKING_PUZZLE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculatePackingPuzzleSpeedScoreRule(workload),
    ),
  });
}
