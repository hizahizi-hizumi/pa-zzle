import {
  calculateSpeedScore,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const MAKE_24_SCORE_MAXIMUMS = {
  speed: 100,
} as const satisfies ScoreMaximums<"speed">;

export const MAKE_24_SPEED_FULL_SCORE_MS = 60_000;
export const MAKE_24_SPEED_ZERO_SCORE_RATIO = 5;

export type Make24PlayScore = PlayScore<keyof typeof MAKE_24_SCORE_MAXIMUMS>;

export const make24SpeedScoreRule: SpeedScoreRule = createSpeedScoreRule(
  MAKE_24_SPEED_FULL_SCORE_MS,
  MAKE_24_SPEED_ZERO_SCORE_RATIO,
);

export function calculateMake24PlayScore(elapsedMs: number): Make24PlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      MAKE_24_SCORE_MAXIMUMS.speed,
      elapsedMs,
      make24SpeedScoreRule,
    ),
  });
}
