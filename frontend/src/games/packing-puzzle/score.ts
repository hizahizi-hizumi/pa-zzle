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
export const PACKING_PUZZLE_SPEED_PER_PIECE_MS = 4_000;
export const PACKING_PUZZLE_SPEED_PER_ROTATION_MS = 1_000;
export const PACKING_PUZZLE_SPEED_PER_IMAGINED_PLACEMENT_MS = 1_000;
export const PACKING_PUZZLE_SPEED_PER_LOOKAHEAD_STEP_MS = 15_000;

export const PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO = 3;

export type PackingPuzzlePlayScore = PlayScore<
  keyof typeof PACKING_PUZZLE_SCORE_MAXIMUMS
>;

type PackingPuzzlePlayScoreInput = {
  elapsedMs: number;
  workload: PackingPuzzleWorkload;
};

const COUNTED_TIME_STEP_MS = 1_000;

/** 時間は秒未満を切り捨てて表示する。並べて見せる時間・基準時間・差・点がそろうよう、表示と同じ秒で数える。 */
function toCountedMs(elapsedMs: number): number {
  return Math.floor(elapsedMs / COUNTED_TIME_STEP_MS) * COUNTED_TIME_STEP_MS;
}

export function calculatePackingPuzzleSpeedScoreRule({
  pieceCount,
  rotationCount,
  imaginedPlacementCount,
  lookaheadStepCount,
}: PackingPuzzleWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    PACKING_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
      pieceCount * PACKING_PUZZLE_SPEED_PER_PIECE_MS +
      rotationCount * PACKING_PUZZLE_SPEED_PER_ROTATION_MS +
      imaginedPlacementCount * PACKING_PUZZLE_SPEED_PER_IMAGINED_PLACEMENT_MS +
      lookaheadStepCount * PACKING_PUZZLE_SPEED_PER_LOOKAHEAD_STEP_MS,
    PACKING_PUZZLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculatePackingPuzzleTimeDeltaMs({
  elapsedMs,
  workload,
}: PackingPuzzlePlayScoreInput): number {
  return calculateTimeDeltaMs(
    toCountedMs(elapsedMs),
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
      toCountedMs(elapsedMs),
      calculatePackingPuzzleSpeedScoreRule(workload),
    ),
  });
}
