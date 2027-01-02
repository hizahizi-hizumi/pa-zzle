import type { MatchstickSolveWorkload } from "@/games/matchstick/problem/problem";
import type { MatchstickSessionResult } from "@/games/matchstick/session/session";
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

export const MATCHSTICK_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

// 置く場所を指が間違えたことと考え違いは見分けられないので、1、2回では評価段階が大きく落ちない値にする。
export const MATCHSTICK_MISSED_PLACEMENT_PENALTY = 5;

export const MATCHSTICK_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const MATCHSTICK_SPEED_PER_MOVE_MS = 3_000;
export const MATCHSTICK_SPEED_PER_CALCULATION_MS = 5_000;
export const MATCHSTICK_SPEED_ZERO_SCORE_RATIO = 3;

export type MatchstickPlayScore = PlayScore<
  keyof typeof MATCHSTICK_SCORE_MAXIMUMS
>;

type MatchstickPlayScoreInput = MatchstickSessionResult & {
  workload: MatchstickSolveWorkload;
};

export function calculateMatchstickSpeedScoreRule({
  moveLimit,
  calculationCount,
}: MatchstickSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    MATCHSTICK_SPEED_INITIAL_RECOGNITION_MS +
      moveLimit * MATCHSTICK_SPEED_PER_MOVE_MS +
      calculationCount * MATCHSTICK_SPEED_PER_CALCULATION_MS,
    MATCHSTICK_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateMatchstickTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<MatchstickPlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateMatchstickSpeedScoreRule(workload),
  );
}

export function calculateMatchstickPlayScore({
  elapsedMs,
  missedPlacementCount,
  workload,
}: MatchstickPlayScoreInput): MatchstickPlayScore {
  return sumPlayScore({
    accuracy: subtractWithFloor(
      MATCHSTICK_SCORE_MAXIMUMS.accuracy,
      missedPlacementCount * MATCHSTICK_MISSED_PLACEMENT_PENALTY,
    ),
    speed: calculateSpeedScore(
      MATCHSTICK_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateMatchstickSpeedScoreRule(workload),
    ),
  });
}
