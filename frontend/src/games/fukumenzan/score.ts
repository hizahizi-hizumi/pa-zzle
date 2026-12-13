import type { FukumenzanWorkload } from "@/games/fukumenzan/problem/workload";
import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const FUKUMENZAN_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const FUKUMENZAN_SPEED_INITIAL_RECOGNITION_MS = 20_000;
export const FUKUMENZAN_SPEED_PER_LETTER_DECISION_MS = 10_000;
export const FUKUMENZAN_SPEED_PER_LETTER_CELL_MS = 1_000;
/** 数字を仮に置き、人の手18手まで枝を追って矛盾を見る、場合分け1回の時間（1手1.5秒と、置く値を選ぶ3秒）。 */
export const FUKUMENZAN_SPEED_PER_SPLIT_MS = 30_000;
/**
 * 1回押す時間。押す所を目で追って押す。ブリッジパズルの橋1本の操作（押して本数の知らせを確かめる）1.5秒の半分にした。
 * 札を運ぶ1回は、押す2回（札と文字）と同じ時間に数える。
 */
export const FUKUMENZAN_SPEED_PRESS_MS = 750;
export const FUKUMENZAN_SPEED_PRESSES_PER_LETTER = 12;
export const FUKUMENZAN_SPEED_ZERO_SCORE_RATIO = 3;

export type FukumenzanPlayScore = PlayScore<
  keyof typeof FUKUMENZAN_SCORE_MAXIMUMS
>;

type FukumenzanPlayScoreInput = {
  elapsedMs: number;
  workload: FukumenzanWorkload;
};

export function calculateFukumenzanSpeedFullScoreMs({
  letterCount,
  letterCellCount,
  splitCount,
}: FukumenzanWorkload): number {
  return (
    FUKUMENZAN_SPEED_INITIAL_RECOGNITION_MS +
    letterCount *
      (FUKUMENZAN_SPEED_PER_LETTER_DECISION_MS +
        FUKUMENZAN_SPEED_PRESSES_PER_LETTER * FUKUMENZAN_SPEED_PRESS_MS) +
    letterCellCount * FUKUMENZAN_SPEED_PER_LETTER_CELL_MS +
    splitCount * FUKUMENZAN_SPEED_PER_SPLIT_MS
  );
}

export function calculateFukumenzanSpeedScoreRule(
  workload: FukumenzanWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateFukumenzanSpeedFullScoreMs(workload),
    FUKUMENZAN_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateFukumenzanTimeDeltaMs({
  elapsedMs,
  workload,
}: FukumenzanPlayScoreInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateFukumenzanSpeedScoreRule(workload),
  );
}

export function calculateFukumenzanPlayScore({
  elapsedMs,
  workload,
}: FukumenzanPlayScoreInput): FukumenzanPlayScore {
  const speed = calculateSpeedScore(
    FUKUMENZAN_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateFukumenzanSpeedScoreRule(workload),
  );

  return sumPlayScore({ speed });
}
