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
import { SOLITAIRE_STOCK_CARD_COUNT } from "@/games/solitaire/problem/problem";
import type { SolitaireSolveWorkload } from "@/games/solitaire/problem/workload";
import { SOLITAIRE_CARD_COUNT } from "@/games/solitaire/puzzle/card";

export const SOLITAIRE_SCORE_MAXIMUMS = {
  stability: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"stability" | "speed">;

/**
 * 山札を押す手でない手を1手取り消すごとに減らす点。取り消さずに基準時間の2.5倍かけて運び切ったプレイと、基準時間で10手
 * 取り消したプレイが同じ点になる重さに置く。読み違いを待ったで戻すと、解けなくした手まで中央値9手戻る（導入調査の計測7）。
 */
export const SOLITAIRE_RETRACTED_MOVE_PENALTY = 3;

export const SOLITAIRE_SPEED_INITIAL_RECOGNITION_MS = 15_000;
export const SOLITAIRE_SPEED_PER_FOUNDATION_MOVE_MS = 2_000;
export const SOLITAIRE_SPEED_PER_STOCK_CARD_MS = 2_000;
export const SOLITAIRE_SPEED_PER_EXTRA_MOVE_MS = 5_000;
export const SOLITAIRE_SPEED_ZERO_SCORE_RATIO = 3;

export type SolitairePlayScore = PlayScore<
  keyof typeof SOLITAIRE_SCORE_MAXIMUMS
>;

type SolitaireTimeDeltaInput = {
  elapsedMs: number;
  workload: SolitaireSolveWorkload;
};

type SolitairePlayScoreInput = SolitaireTimeDeltaInput & {
  retractedMoveCount: number;
};

function calculateSolitaireSpeedFullScoreMs({
  extraMoveCount,
}: SolitaireSolveWorkload): number {
  return (
    SOLITAIRE_SPEED_INITIAL_RECOGNITION_MS +
    SOLITAIRE_CARD_COUNT * SOLITAIRE_SPEED_PER_FOUNDATION_MOVE_MS +
    SOLITAIRE_STOCK_CARD_COUNT * SOLITAIRE_SPEED_PER_STOCK_CARD_MS +
    Math.max(0, extraMoveCount) * SOLITAIRE_SPEED_PER_EXTRA_MOVE_MS
  );
}

export function calculateSolitaireSpeedScoreRule(
  workload: SolitaireSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateSolitaireSpeedFullScoreMs(workload),
    SOLITAIRE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateSolitaireTimeDeltaMs({
  elapsedMs,
  workload,
}: SolitaireTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateSolitaireSpeedScoreRule(workload),
  );
}

export function calculateSolitairePlayScore({
  elapsedMs,
  workload,
  retractedMoveCount,
}: SolitairePlayScoreInput): SolitairePlayScore {
  return sumPlayScore({
    stability: subtractWithFloor(
      SOLITAIRE_SCORE_MAXIMUMS.stability,
      retractedMoveCount * SOLITAIRE_RETRACTED_MOVE_PENALTY,
    ),
    speed: calculateSpeedScore(
      SOLITAIRE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateSolitaireSpeedScoreRule(workload),
    ),
  });
}

export const _private = { calculateSolitaireSpeedFullScoreMs };
