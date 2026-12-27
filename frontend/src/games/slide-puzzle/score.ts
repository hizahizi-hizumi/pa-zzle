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
import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";

export const SLIDE_PUZZLE_SCORE_MAXIMUMS = {
  efficiency: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"efficiency" | "speed">;

export const slidePuzzleSpeedInitialRecognitionMsByBoardSize: Record<
  SlidePuzzleBoardSize,
  number
> = {
  3: 5_000,
  4: 10_000,
  5: 15_000,
};
export const SLIDE_PUZZLE_SPEED_PER_OPTIMAL_MOVE_MS = 2_000;
export const SLIDE_PUZZLE_SPEED_ZERO_SCORE_RATIO = 2;

export type SlidePuzzlePlayScore = PlayScore<
  keyof typeof SLIDE_PUZZLE_SCORE_MAXIMUMS
>;

type SlidePuzzleSpeedFullScoreInput = {
  boardSize: SlidePuzzleBoardSize;
  optimalMoveCount: number;
};

type SlidePuzzleTimeDeltaInput = SlidePuzzleSpeedFullScoreInput & {
  elapsedMs: number;
};

type SlidePuzzleMoveDeltaInput = {
  moveCount: number;
  optimalMoveCount: number;
};

type SlidePuzzlePlayScoreInput = SlidePuzzleTimeDeltaInput &
  SlidePuzzleMoveDeltaInput;

function calculateSlidePuzzleSpeedFullScoreMs({
  boardSize,
  optimalMoveCount,
}: SlidePuzzleSpeedFullScoreInput): number {
  return (
    slidePuzzleSpeedInitialRecognitionMsByBoardSize[boardSize] +
    Math.max(0, optimalMoveCount) * SLIDE_PUZZLE_SPEED_PER_OPTIMAL_MOVE_MS
  );
}

export function calculateSlidePuzzleSpeedScoreRule(
  input: SlidePuzzleSpeedFullScoreInput,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateSlidePuzzleSpeedFullScoreMs(input),
    SLIDE_PUZZLE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateSlidePuzzleTimeDeltaMs({
  elapsedMs,
  ...input
}: SlidePuzzleTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateSlidePuzzleSpeedScoreRule(input),
  );
}

export function calculateSlidePuzzleMoveDelta({
  moveCount,
  optimalMoveCount,
}: SlidePuzzleMoveDeltaInput): number {
  return moveCount - optimalMoveCount;
}

export function calculateSlidePuzzlePlayScore({
  elapsedMs,
  moveCount,
  boardSize,
  optimalMoveCount,
}: SlidePuzzlePlayScoreInput): SlidePuzzlePlayScore {
  const efficiency =
    optimalMoveCount <= 0 || moveCount <= optimalMoveCount
      ? SLIDE_PUZZLE_SCORE_MAXIMUMS.efficiency
      : calculateLinearScore(
          SLIDE_PUZZLE_SCORE_MAXIMUMS.efficiency,
          optimalMoveCount / moveCount,
        );

  const speed = calculateSpeedScore(
    SLIDE_PUZZLE_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateSlidePuzzleSpeedScoreRule({ boardSize, optimalMoveCount }),
  );

  return sumPlayScore({ efficiency, speed });
}

export const _private = { calculateSlidePuzzleSpeedFullScoreMs };
