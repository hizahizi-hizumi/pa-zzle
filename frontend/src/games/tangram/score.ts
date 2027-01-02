import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";
import type { TangramWorkload } from "@/games/tangram/problem/workload";

export const TANGRAM_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

/** 影を見渡し、7枚を回して運ぶ時間。 */
export const TANGRAM_SPEED_BASE_MS = 60_000;
/** 埋まらない置き方を1枚置き、気づいて外す時間。 */
export const TANGRAM_SPEED_PER_MISPLACEMENT_MS = 6_000;
export const TANGRAM_SPEED_ZERO_SCORE_RATIO = 3;

export type TangramPlayScore = PlayScore<keyof typeof TANGRAM_SCORE_MAXIMUMS>;

type TangramPlayScoreInput = {
  elapsedMs: number;
  workload: TangramWorkload;
};

const COUNTED_TIME_STEP_MS = 1_000;

/** 時間は秒未満を切り捨てて表示する。並べて見せる時間・基準時間・差・点がそろうよう、表示と同じ秒で数える。 */
function toCountedMs(elapsedMs: number): number {
  return Math.floor(elapsedMs / COUNTED_TIME_STEP_MS) * COUNTED_TIME_STEP_MS;
}

export function calculateTangramSpeedScoreRule({
  expectedMisplacementCount,
}: TangramWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    TANGRAM_SPEED_BASE_MS +
      expectedMisplacementCount * TANGRAM_SPEED_PER_MISPLACEMENT_MS,
    TANGRAM_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateTangramTimeDeltaMs({
  elapsedMs,
  workload,
}: TangramPlayScoreInput): number {
  return calculateTimeDeltaMs(
    toCountedMs(elapsedMs),
    calculateTangramSpeedScoreRule(workload),
  );
}

export function calculateTangramPlayScore({
  elapsedMs,
  workload,
}: TangramPlayScoreInput): TangramPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      TANGRAM_SCORE_MAXIMUMS.speed,
      toCountedMs(elapsedMs),
      calculateTangramSpeedScoreRule(workload),
    ),
  });
}
