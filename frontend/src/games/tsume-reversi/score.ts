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
import type { TsumeReversiSessionResult } from "@/games/tsume-reversi/session/session";

export const TSUME_REVERSI_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

export const TSUME_REVERSI_WRONG_MOVE_PENALTY = 15;

export const TSUME_REVERSI_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const TSUME_REVERSI_SPEED_PER_BLACK_TURN_MS = 12_000;
export const TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO = 3;

export type TsumeReversiPlayScore = PlayScore<
  keyof typeof TSUME_REVERSI_SCORE_MAXIMUMS
>;

/** 基準時間を決める問題の量。`blackTurnCount` は `TsumeReversiProblemPoolEntry` の値。 */
export type TsumeReversiScoredWorkload = {
  blackTurnCount: number;
};

type TsumeReversiPlayScoreInput = TsumeReversiSessionResult & {
  workload: TsumeReversiScoredWorkload;
};

export function calculateTsumeReversiSpeedScoreRule({
  blackTurnCount,
}: TsumeReversiScoredWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    TSUME_REVERSI_SPEED_INITIAL_RECOGNITION_MS +
      blackTurnCount * TSUME_REVERSI_SPEED_PER_BLACK_TURN_MS,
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
