import type { RopeUntangleWorkload } from "@/games/rope-untangle/problem/problem-pool";
import type { RopeUntangleSessionResult } from "@/games/rope-untangle/session/session";
import {
  calculateLinearScore,
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

// 手の速さを競わせない。最短の手数でほどいた人が、どれだけ時間をかけても、4手以上余分に動かした人に抜かれない重さにする。
export const ROPE_UNTANGLE_SCORE_MAXIMUMS = {
  efficiency: 80,
  speed: 20,
} as const satisfies ScoreMaximums<"efficiency" | "speed">;

/** 余分な手がこの数のとき、効率の点は満点の半分になる。 */
export const ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES = 10;

/** 始めの盤で、どのロープがどれを押さえているかを見渡す時間。 */
export const ROPE_UNTANGLE_SPEED_READING_MS = 10_000;
/** 動かすロープと穴を選び、運ぶ時間。 */
export const ROPE_UNTANGLE_SPEED_PER_MINIMUM_MOVE_MS = 8_000;
/**
 * ロープをどけておく先を決めるのに、頭の中で1手進める時間。
 * これより長いと、上のレベルで基準時間の過半を読みが占め、同じ速さで解く人の点が上のレベルほど甘くなる。
 */
export const ROPE_UNTANGLE_SPEED_PER_IMAGINED_MOVE_MS = 3_000;
/** 先を読む遊びの箱入り娘・詰将棋・一筆書き・ミラーパズルと同じ倍率。基準時間の2倍で速さは半分残る。 */
export const ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO = 3;

export type RopeUntanglePlayScore = PlayScore<
  keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS
>;

type RopeUntangleTimeInput = Pick<RopeUntangleSessionResult, "elapsedMs"> & {
  workload: RopeUntangleWorkload;
};

type RopeUntangleMoveInput = Pick<RopeUntangleSessionResult, "moveCount"> & {
  workload: RopeUntangleWorkload;
};

/**
 * 頭の中で進める手の数。どける手は、盤が良くなる所まで先を読まないと選べないので、1回ごとに先読みの手数だけ進める。
 * 動かせない端は、最短手数・先読みの手数・どける手の回数を増やす形で入る。
 */
export function countRopeUntangleImaginedMoves({
  lookaheadMoveCount,
  setAsideMoveCount,
}: RopeUntangleWorkload): number {
  return setAsideMoveCount * lookaheadMoveCount;
}

export function calculateRopeUntangleSpeedScoreRule(
  workload: RopeUntangleWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    ROPE_UNTANGLE_SPEED_READING_MS +
      workload.minimumMoveCount * ROPE_UNTANGLE_SPEED_PER_MINIMUM_MOVE_MS +
      countRopeUntangleImaginedMoves(workload) *
        ROPE_UNTANGLE_SPEED_PER_IMAGINED_MOVE_MS,
    ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateRopeUntangleTimeDeltaMs({
  elapsedMs,
  workload,
}: RopeUntangleTimeInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateRopeUntangleSpeedScoreRule(workload),
  );
}

// 同じ端を続けて動かした手もまとめずに数える。置き場所を選び直したのは穴の読み違いで、画面の手数とも同じ数になる。
export function countRopeUntangleExtraMoves({
  moveCount,
  workload,
}: RopeUntangleMoveInput): number {
  return moveCount - workload.minimumMoveCount;
}

// 上のレベルでは余分な手が十数手になることが珍しくない。1手ごとに同じ点を引くと、数手の差か十数手の差のどちらかが点に出ない。
function calculateEfficiencyScore(input: RopeUntangleMoveInput): number {
  return calculateLinearScore(
    ROPE_UNTANGLE_SCORE_MAXIMUMS.efficiency,
    ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES /
      (ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES +
        countRopeUntangleExtraMoves(input)),
  );
}

export function calculateRopeUntanglePlayScore({
  elapsedMs,
  moveCount,
  workload,
}: RopeUntangleTimeInput & RopeUntangleMoveInput): RopeUntanglePlayScore {
  return sumPlayScore({
    efficiency: calculateEfficiencyScore({ moveCount, workload }),
    speed: calculateSpeedScore(
      ROPE_UNTANGLE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateRopeUntangleSpeedScoreRule(workload),
    ),
  });
}
