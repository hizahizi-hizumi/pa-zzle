import {
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  subtractWithFloor,
  sumPlayScore,
} from "@/games/score";

export const WADO_KAICHIN_SCORE_MAXIMUMS = {
  speed: 80,
  accuracy: 20,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

export const WADO_KAICHIN_MISMATCHED_KANJI_PENALTY = 5;

export const WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO = 5;

export const wadoKaichinSpeedScoreRule = createSpeedScoreRule(
  30_000,
  WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO,
);

export type WadoKaichinPlayScore = PlayScore<
  keyof typeof WADO_KAICHIN_SCORE_MAXIMUMS
>;

type WadoKaichinPlayScoreInput = {
  elapsedMs: number;
  mismatchedKanjiCount: number;
};

export function calculateWadoKaichinTimeDeltaMs(elapsedMs: number): number {
  return calculateTimeDeltaMs(elapsedMs, wadoKaichinSpeedScoreRule);
}

export function calculateWadoKaichinPlayScore({
  elapsedMs,
  mismatchedKanjiCount,
}: WadoKaichinPlayScoreInput): WadoKaichinPlayScore {
  return sumPlayScore({
    speed: calculateSpeedScore(
      WADO_KAICHIN_SCORE_MAXIMUMS.speed,
      elapsedMs,
      wadoKaichinSpeedScoreRule,
    ),
    accuracy: subtractWithFloor(
      WADO_KAICHIN_SCORE_MAXIMUMS.accuracy,
      mismatchedKanjiCount * WADO_KAICHIN_MISMATCHED_KANJI_PENALTY,
    ),
  });
}
