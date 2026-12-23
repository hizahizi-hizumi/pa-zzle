import type { LineConnectSolveWorkload } from "@/games/line-connect/problem/problem";
import {
  calculateSpeedScore,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  subtractWithFloor,
  sumPlayScore,
} from "@/games/score";

export const LINE_CONNECT_SCORE_MAXIMUMS = {
  speed: 70,
  accuracy: 30,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

// 考えを書き留める手段が線のほかに無いので、1、2回のつなぎ直しでは評価段階が `great` にとどまる値にする。
export const LINE_CONNECT_REROUTE_PENALTY = 5;

export const LINE_CONNECT_SPEED_INITIAL_RECOGNITION_MS = 10_000;
export const LINE_CONNECT_SPEED_PER_CELL_MS = 1_200;
export const LINE_CONNECT_SPEED_PER_LINE_MS = 2_000;
export const LINE_CONNECT_SPEED_PER_READING_MS = 8_000;
export const LINE_CONNECT_SPEED_PER_LOOKAHEAD_MS = 20_000;

export const LINE_CONNECT_SPEED_ZERO_SCORE_RATIO = 3;

export type LineConnectPlayScore = PlayScore<
  keyof typeof LINE_CONNECT_SCORE_MAXIMUMS
>;

type LineConnectPlayScoreInput = {
  elapsedMs: number;
  rerouteCount: number;
  workload: LineConnectSolveWorkload;
};

export function calculateLineConnectSpeedScoreRule({
  cellCount,
  lineCount,
  readingCount,
  lookaheadCount,
}: LineConnectSolveWorkload): SpeedScoreRule {
  return createSpeedScoreRule(
    LINE_CONNECT_SPEED_INITIAL_RECOGNITION_MS +
      cellCount * LINE_CONNECT_SPEED_PER_CELL_MS +
      lineCount * LINE_CONNECT_SPEED_PER_LINE_MS +
      (readingCount - lookaheadCount) * LINE_CONNECT_SPEED_PER_READING_MS +
      lookaheadCount * LINE_CONNECT_SPEED_PER_LOOKAHEAD_MS,
    LINE_CONNECT_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateLineConnectPlayScore({
  elapsedMs,
  rerouteCount,
  workload,
}: LineConnectPlayScoreInput): LineConnectPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      LINE_CONNECT_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateLineConnectSpeedScoreRule(workload),
    ),
    accuracy: subtractWithFloor(
      LINE_CONNECT_SCORE_MAXIMUMS.accuracy,
      rerouteCount * LINE_CONNECT_REROUTE_PENALTY,
    ),
  });
}
