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
import type { TsumeReversiSolvingWork } from "@/games/tsume-reversi/problem/problem";
import type { TsumeReversiSessionResult } from "@/games/tsume-reversi/session/session";

export const TSUME_REVERSI_SCORE_MAXIMUMS = {
  accuracy: 80,
  speed: 20,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

// 速さの満点より大きくし、どれだけ遅くても、はずれの手を打たずに解いたプレイが、はずれの手を打ったプレイより下にならないようにする。
export const TSUME_REVERSI_WRONG_MOVE_PENALTY = 25;

const SPEED_INITIAL_RECOGNITION_MS = 10_000;
const SPEED_PER_BLACK_TURN_MS = 3_000;
// 白が打つまでの間と、裏返りを見届ける間。
const SPEED_PER_WHITE_REPLY_MS = 2_000;
// 読んだ形は次の読みに使い回せるので、読む時間は手の数に比例せず、平方根に比例して増えるとみなす。
const SPEED_PER_READ_MOVE_ROOT_MS = 12_000;
const SPEED_FULL_SCORE_STEP_MS = 1_000;
export const TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO = 3;

export type TsumeReversiPlayScore = PlayScore<
  keyof typeof TSUME_REVERSI_SCORE_MAXIMUMS
>;

/** 基準時間を決める問題の量。レベルは使わない。 */
export type TsumeReversiScoredWorkload = TsumeReversiSolvingWork;

/** 正確さが0点になる、はずれの手の回数。 */
export function countTsumeReversiWrongMovesToZeroAccuracy(): number {
  return Math.ceil(
    TSUME_REVERSI_SCORE_MAXIMUMS.accuracy / TSUME_REVERSI_WRONG_MOVE_PENALTY,
  );
}

type TsumeReversiPlayScoreInput = Pick<
  TsumeReversiSessionResult,
  "elapsedMs" | "wrongMoveCount"
> & {
  workload: TsumeReversiScoredWorkload;
};

export function calculateTsumeReversiSpeedScoreRule({
  blackTurnCount,
  whiteReplyCount,
  readMoveCount,
}: TsumeReversiScoredWorkload): SpeedScoreRule {
  const fullScoreMs =
    SPEED_INITIAL_RECOGNITION_MS +
    blackTurnCount * SPEED_PER_BLACK_TURN_MS +
    whiteReplyCount * SPEED_PER_WHITE_REPLY_MS +
    Math.sqrt(readMoveCount) * SPEED_PER_READ_MOVE_ROOT_MS;
  return createSpeedScoreRule(
    Math.round(fullScoreMs / SPEED_FULL_SCORE_STEP_MS) *
      SPEED_FULL_SCORE_STEP_MS,
    TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateTsumeReversiTimeDeltaMs({
  elapsedMs,
  workload,
}: Pick<TsumeReversiPlayScoreInput, "elapsedMs" | "workload">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateTsumeReversiSpeedScoreRule(workload),
  );
}

export function calculateTsumeReversiPlayScore({
  elapsedMs,
  wrongMoveCount,
  workload,
}: TsumeReversiPlayScoreInput): TsumeReversiPlayScore {
  return sumPlayScore({
    accuracy: subtractWithFloor(
      TSUME_REVERSI_SCORE_MAXIMUMS.accuracy,
      wrongMoveCount * TSUME_REVERSI_WRONG_MOVE_PENALTY,
    ),
    speed: calculateSpeedScore(
      TSUME_REVERSI_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateTsumeReversiSpeedScoreRule(workload),
    ),
  });
}
