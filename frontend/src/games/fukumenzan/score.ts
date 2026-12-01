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

/**
 * 速さだけで採点する。解と違う数字を入れたこと（盤面での場合分け）は時間に表れ、数えても上手さを分けない
 * （`覆面算実装前提調査.md` §4.1 の D-14）。係数はすべて実プレイで確かめる前の仮置き。
 */
export const FUKUMENZAN_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

/** 式を見て、どの桁から読むかを決めるまでの時間。 */
export const FUKUMENZAN_SPEED_INITIAL_RECOGNITION_MS = 20_000;
/** 文字1つの数字を、桁の足し算と違う数字の約束から絞って決める時間。 */
export const FUKUMENZAN_SPEED_PER_LETTER_DECISION_MS = 10_000;
/** 式の文字1つを、桁ごとに見比べて読む時間。 */
export const FUKUMENZAN_SPEED_PER_LETTER_CELL_MS = 1_000;
/** 数字を仮に置き、人の手18手まで枝を追って矛盾を見る、場合分け1回の時間（1手1.5秒と、置く値を選ぶ3秒）。 */
export const FUKUMENZAN_SPEED_PER_SPLIT_MS = 30_000;
/**
 * 1回押す時間。押す所を目で追って押す。ブリッジパズルの橋1本の操作（押して本数の知らせを確かめる）1.5秒の半分にした。
 * 札を運ぶ1回は、押す2回（札と文字）と同じ時間に数える。
 */
export const FUKUMENZAN_SPEED_PRESS_MS = 750;
/**
 * 文字1つに要る、候補を書いて絞る人の押す回数。候補が1段に収まる5つまで絞れた所で書き、1つになるまで消してから入れる人を
 * 数える: 文字を選ぶ1回・候補を書く5回・消す4回・札と文字を押して入れる2回。問題集の全問で、桁を1つずつ読んで候補が5つ以下に
 * なった所で書くとして数えると、文字1つあたりの押す回数の問題ごとの平均は、どのレベルでもこの値を超えない
 * （`覆面算実装前提調査.md` §4.1 の D-14）。候補を書く人を時間で罰さないように、基準時間にこの操作の時間を含める。
 */
export const FUKUMENZAN_SPEED_PRESSES_PER_LETTER = 12;
/** 0点になる時間の、基準時間に対する倍率。 */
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
