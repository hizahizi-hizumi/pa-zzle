import type { FleetPuzzleSolveWorkload } from "@/games/fleet-puzzle/problem/problem";
import type { FleetPuzzleSessionResult } from "@/games/fleet-puzzle/session/session";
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

export const FLEET_PUZZLE_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

// 1か所の読み違いは、そこから続けて決めた船ごと、3隻ほどの置き直しになる。1回の読み違いでは、評価段階が `great` にとどまる値にする。
export const FLEET_PUZZLE_RETRACTED_SHIP_PENALTY = 3;

export const FLEET_PUZZLE_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const FLEET_PUZZLE_SPEED_PER_HIDDEN_CELL_MS = 1_500;
export const FLEET_PUZZLE_SPEED_PER_PLAIN_STALL_MS = 5_000;
export const FLEET_PUZZLE_SPEED_PER_SINGLE_LOOKAHEAD_MS = 20_000;
export const FLEET_PUZZLE_SPEED_PER_DEEP_LOOKAHEAD_MS = 35_000;
export const FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO = 2;

export type FleetPuzzlePlayScore = PlayScore<
  keyof typeof FLEET_PUZZLE_SCORE_MAXIMUMS
>;

type FleetPuzzlePlayScoreInput = Pick<
  FleetPuzzleSessionResult,
  "elapsedMs" | "retractedShipCount"
> & {
  workload: FleetPuzzleSolveWorkload;
};

/**
 * 基本の読みで進めなくなった所を、読みの重さで分けた数。
 * - `plainStallCount`: 先読みの要らない所。先読みが要っても、終盤で残りを見渡せる所を含む。
 * - `singleLookaheadCount`: 1手先を読む所。
 * - `deepLookaheadCount`: 2手先を読む所。
 */
export function countFleetPuzzleStallsByWeight({
  stallCount,
  lookaheadCount,
  deepLookaheadCount,
}: FleetPuzzleSolveWorkload) {
  return {
    plainStallCount: stallCount - lookaheadCount,
    singleLookaheadCount: lookaheadCount - deepLookaheadCount,
    deepLookaheadCount,
  };
}

export function calculateFleetPuzzleSpeedScoreRule(
  workload: FleetPuzzleSolveWorkload,
): SpeedScoreRule {
  const { plainStallCount, singleLookaheadCount, deepLookaheadCount } =
    countFleetPuzzleStallsByWeight(workload);
  return createSpeedScoreRule(
    FLEET_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
      workload.hiddenCellCount * FLEET_PUZZLE_SPEED_PER_HIDDEN_CELL_MS +
      plainStallCount * FLEET_PUZZLE_SPEED_PER_PLAIN_STALL_MS +
      singleLookaheadCount * FLEET_PUZZLE_SPEED_PER_SINGLE_LOOKAHEAD_MS +
      deepLookaheadCount * FLEET_PUZZLE_SPEED_PER_DEEP_LOOKAHEAD_MS,
    FLEET_PUZZLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateFleetPuzzleTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<FleetPuzzlePlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateFleetPuzzleSpeedScoreRule(workload),
  );
}

export function calculateFleetPuzzlePlayScore({
  elapsedMs,
  retractedShipCount,
  workload,
}: FleetPuzzlePlayScoreInput): FleetPuzzlePlayScore {
  return sumPlayScore({
    accuracy: subtractWithFloor(
      FLEET_PUZZLE_SCORE_MAXIMUMS.accuracy,
      retractedShipCount * FLEET_PUZZLE_RETRACTED_SHIP_PENALTY,
    ),
    speed: calculateSpeedScore(
      FLEET_PUZZLE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateFleetPuzzleSpeedScoreRule(workload),
    ),
  });
}
