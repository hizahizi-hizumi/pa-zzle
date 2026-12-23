import type { FleetPuzzleSolveWorkload } from "@/games/fleet-puzzle/problem/problem";
import {
  calculateSpeedScore,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const FLEET_PUZZLE_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const FLEET_PUZZLE_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const FLEET_PUZZLE_SPEED_PER_HIDDEN_CELL_MS = 2_000;
export const FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO = 3;

export type FleetPuzzlePlayScore = PlayScore<
  keyof typeof FLEET_PUZZLE_SCORE_MAXIMUMS
>;

type FleetPuzzlePlayScoreInput = {
  elapsedMs: number;
  workload: FleetPuzzleSolveWorkload;
};

export function calculateFleetPuzzleSpeedScoreRule({
  hiddenCellCount,
}: FleetPuzzleSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    FLEET_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
      hiddenCellCount * FLEET_PUZZLE_SPEED_PER_HIDDEN_CELL_MS,
    FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateFleetPuzzlePlayScore({
  elapsedMs,
  workload,
}: FleetPuzzlePlayScoreInput): FleetPuzzlePlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      FLEET_PUZZLE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateFleetPuzzleSpeedScoreRule(workload),
    ),
  });
}
