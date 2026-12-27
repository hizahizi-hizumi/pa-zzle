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
  efficiency: 80,
  speed: 20,
} as const satisfies ScoreMaximums<"efficiency" | "speed">;

export const KOTOBA_ATE_TARGET_GUESS_COUNT = 4;
// 同じ人でも回数は1、2回ばらつくので、1回の差では評価段階が1つより多く動かない値にする。
export const KOTOBA_ATE_EXTRA_GUESS_PENALTY = 10;
export const KOTOBA_ATE_SPEED_INITIAL_RECOGNITION_MS = 30_000;
export const KOTOBA_ATE_SPEED_PER_TARGET_GUESS_MS = 25_000;
export const KOTOBA_ATE_SPEED_PER_TYPED_KANA_MS = 5_000;
export const KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO = 3;

export type KotobaAtePlayScore = PlayScore<
  keyof typeof KOTOBA_ATE_SCORE_MAXIMUMS
>;

export type KotobaAteScoreReference = {
  targetGuessCount: number;
  wordLength: number;
};

export type KotobaAtePlayScoreInput = KotobaAteScoreReference & {
  elapsedMs: number;
  guessCount: number;
};

export function calculateKotobaAteSpeedScoreRule({
  targetGuessCount,
  wordLength,
}: KotobaAteScoreReference): SpeedScoreRule {
  return createSpeedScoreRule(
    KOTOBA_ATE_SPEED_INITIAL_RECOGNITION_MS +
      targetGuessCount *
        (KOTOBA_ATE_SPEED_PER_TARGET_GUESS_MS +
          wordLength * KOTOBA_ATE_SPEED_PER_TYPED_KANA_MS),
    KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateKotobaAteTimeDeltaMs({
  elapsedMs,
  ...reference
}: Omit<KotobaAtePlayScoreInput, "guessCount">): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateKotobaAteSpeedScoreRule(reference),
  );
}

export function calculateKotobaAtePlayScore({
  elapsedMs,
  guessCount,
  ...reference
}: KotobaAtePlayScoreInput): KotobaAtePlayScore {
  const extraGuessCount = Math.max(0, guessCount - reference.targetGuessCount);
  return sumPlayScore({
    efficiency: subtractWithFloor(
      KOTOBA_ATE_SCORE_MAXIMUMS.efficiency,
      extraGuessCount * KOTOBA_ATE_EXTRA_GUESS_PENALTY,
    ),
    speed: calculateSpeedScore(
      KOTOBA_ATE_SCORE_MAXIMUMS.speed,
      elapsedMs,
      calculateKotobaAteSpeedScoreRule(reference),
    ),
  });
}
