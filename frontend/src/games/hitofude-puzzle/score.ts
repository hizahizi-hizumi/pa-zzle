import type { HitofudePuzzleSolveWorkload } from "@/games/hitofude-puzzle/problem/problem";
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

export const HITOFUDE_PUZZLE_SCORE_MAXIMUMS = {
  speed: 60,
  accuracy: 40,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

/**
 * 引き直し1回ごとの正確さの減点（暫定値）。
 * 押し間違いを直した程度（3回まで）なら、ほかが満点で great に残る。
 */
export const HITOFUDE_PUZZLE_BACKTRACK_PENALTY = 3;

export const HITOFUDE_PUZZLE_SPEED_INITIAL_RECOGNITION_MS = 5_000;
export const HITOFUDE_PUZZLE_SPEED_PER_OPEN_CELL_MS = 500;
export const HITOFUDE_PUZZLE_SPEED_PER_FATAL_BRANCH_MS = 3_000;
export const HITOFUDE_PUZZLE_SPEED_PER_ASSUMPTION_MS = 3_000;
export const HITOFUDE_PUZZLE_SPEED_PER_REFUTATION_STEP_MS = 1_000;
/**
 * 基準時間に数える先読みの手数の合計の上限（暫定値）。
 * 先読みの局面を何度も重ねる問題では手数の合計の裾が長い。
 * 読みの当たり外れで時間がぶれる裾を基準時間に入れないよう、レベル5 の問題のおよそ9割が収まる手数で打ち切る。
 */
export const HITOFUDE_PUZZLE_SPEED_REFUTATION_STEP_LIMIT = 45;

/**
 * 0点になる時間の、基準時間に対する倍率（暫定値）。
 * 先読みを要する問題は読みの当たり外れで時間がぶれるので、バイナリパズル（2倍）より緩くし、
 * 基準時間の1.2倍で速さ −6点、1.5倍で −15点にとどめる。
 */
export const HITOFUDE_PUZZLE_SPEED_ZERO_SCORE_RATIO = 3;

export type HitofudePuzzlePlayScore = PlayScore<
  keyof typeof HITOFUDE_PUZZLE_SCORE_MAXIMUMS
>;

type HitofudePuzzleTimeDeltaInput = {
  elapsedMs: number;
  workload: HitofudePuzzleSolveWorkload;
};

type HitofudePuzzlePlayScoreInput = HitofudePuzzleTimeDeltaInput & {
  backtrackCount: number;
};

export function calculateHitofudePuzzleSpeedFullScoreMs({
  openCellCount,
  fatalBranchCount,
  assumptionCount,
  refutationStepCount,
}: HitofudePuzzleSolveWorkload): number {
  return (
    HITOFUDE_PUZZLE_SPEED_INITIAL_RECOGNITION_MS +
    Math.max(0, openCellCount) * HITOFUDE_PUZZLE_SPEED_PER_OPEN_CELL_MS +
    Math.max(0, fatalBranchCount) * HITOFUDE_PUZZLE_SPEED_PER_FATAL_BRANCH_MS +
    Math.max(0, assumptionCount) * HITOFUDE_PUZZLE_SPEED_PER_ASSUMPTION_MS +
    Math.min(
      Math.max(0, refutationStepCount),
      HITOFUDE_PUZZLE_SPEED_REFUTATION_STEP_LIMIT,
    ) *
      HITOFUDE_PUZZLE_SPEED_PER_REFUTATION_STEP_MS
  );
}

export function calculateHitofudePuzzleSpeedScoreRule(
  workload: HitofudePuzzleSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateHitofudePuzzleSpeedFullScoreMs(workload),
    HITOFUDE_PUZZLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateHitofudePuzzleTimeDeltaMs({
  elapsedMs,
  workload,
}: HitofudePuzzleTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateHitofudePuzzleSpeedScoreRule(workload),
  );
}

export function calculateHitofudePuzzlePlayScore({
  elapsedMs,
  backtrackCount,
  workload,
}: HitofudePuzzlePlayScoreInput): HitofudePuzzlePlayScore {
  const speed = calculateSpeedScore(
    HITOFUDE_PUZZLE_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateHitofudePuzzleSpeedScoreRule(workload),
  );
  const accuracy = subtractWithFloor(
    HITOFUDE_PUZZLE_SCORE_MAXIMUMS.accuracy,
    backtrackCount * HITOFUDE_PUZZLE_BACKTRACK_PENALTY,
  );

  return sumPlayScore({ speed, accuracy });
}
