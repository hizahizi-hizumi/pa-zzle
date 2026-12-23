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

export const KOTOBA_ATE_SCORE_MAXIMUMS = {
  efficiency: 70,
  speed: 30,
} as const satisfies ScoreMaximums<"efficiency" | "speed">;

export const KOTOBA_ATE_EXTRA_GUESS_PENALTY = 15;
export const KOTOBA_ATE_SPEED_INITIAL_RECOGNITION_MS = 30_000;
export const KOTOBA_ATE_SPEED_PER_TARGET_GUESS_MS = 45_000;
export const KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO = 3;

export type KotobaAtePlayScore = PlayScore<
  keyof typeof KOTOBA_ATE_SCORE_MAXIMUMS
>;

export type KotobaAtePlayScoreInput = {
  elapsedMs: number;
  guessCount: number;
  targetGuessCount: number;
};

export function calculateKotobaAteSpeedScoreRule(
  targetGuessCount: number,
): SpeedScoreRule {
  return createSpeedScoreRule(
    KOTOBA_ATE_SPEED_INITIAL_RECOGNITION_MS +
      targetGuessCount * KOTOBA_ATE_SPEED_PER_TARGET_GUESS_MS,
    KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateKotobaAteTimeDeltaMs({
  elapsedMs,
  targetGuessCount,
}: Pick<KotobaAtePlayScoreInput, "elapsedMs" | "targetGuessCount">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateKotobaAteSpeedScoreRule(targetGuessCount),
  );
}

export function calculateKotobaAtePlayScore({
  elapsedMs,
  guessCount,
  targetGuessCount,
}: KotobaAtePlayScoreInput): KotobaAtePlayScore {
  const extraGuessCount = Math.max(0, guessCount - targetGuessCount);
  return sumPlayScore({
    efficiency: subtractWithFloor(
      KOTOBA_ATE_SCORE_MAXIMUMS.efficiency,
      extraGuessCount * KOTOBA_ATE_EXTRA_GUESS_PENALTY,
    ),
    speed: calculateSpeedScore(
      KOTOBA_ATE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateKotobaAteSpeedScoreRule(targetGuessCount),
    ),
  });
}
