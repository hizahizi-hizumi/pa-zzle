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

/** 打った運びを取り消さずに運び切ることを主に、速さを次に見る（導入調査の採点の前提）。 */
export const SOLITAIRE_SCORE_MAXIMUMS = {
  stability: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"stability" | "speed">;

/**
 * 山札を押す手でない手を1手取り消すごとに減らす点。取り消さずに基準時間の2.5倍かけて運び切ったプレイと、基準時間で10手
 * 取り消したプレイが同じ点になる重さに置く。読み違いを待ったで戻すと、解けなくした手まで中央値9手戻る（導入調査の計測7）。
 */
export const SOLITAIRE_RETRACTED_MOVE_PENALTY = 3;

// 基準時間は、配り方を解き切る操作と、置き先を選ぶ考えの時間の和。めくりの数は取り出す順で変わり（導入調査の計測5）、
// 解き筋の取り出す順は山札の並びを見ないので、めくりの時間は取り出す山札の札ごとに置く。
/** 配った盤面の列を見渡す時間。 */
export const SOLITAIRE_SPEED_INITIAL_RECOGNITION_MS = 15_000;
/** 札1枚を組札へ運ぶ時間。運べる札を見つけ、置き元と組札を押す。どの配り方も52手。 */
export const SOLITAIRE_SPEED_PER_FOUNDATION_MOVE_MS = 2_000;
/** 山札の札1枚を取り出す時間。山札を押して目当ての札を捨て札に出す。どの配り方も24枚。 */
export const SOLITAIRE_SPEED_PER_STOCK_CARD_MS = 2_000;
/** 組札へ運ぶほかの1手の時間。動かす札と置き先を選んで考え、置き元と置き先を押す。 */
export const SOLITAIRE_SPEED_PER_EXTRA_MOVE_MS = 5_000;
/** 速さが0点になる時間の、基準時間に対する倍率。先を読んで考える時間を、速さの点で大きく落とさない幅に置く。 */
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

/** 基準時間に対するクリア時間の差。負なら基準より速い。 */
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
