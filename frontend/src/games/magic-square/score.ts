import type { MagicSquareSolveWorkload } from "@/games/magic-square/problem/problem";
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

/** 速さを主に、置いた数の置き直しを補助にする。並びは結果画面に出す順。 */
export const MAGIC_SQUARE_SCORE_MAXIMUMS = {
  speed: 70,
  accuracy: 30,
} as const satisfies ScoreMaximums<"speed" | "accuracy">;

/** 置き直し1回の減点。正確さは置き直し10回で0点になる。 */
export const MAGIC_SQUARE_CORRECTION_PENALTY = 3;

/** 基準時間の、盤面を開いて左上の合計を読むまでの時間。 */
export const MAGIC_SQUARE_SPEED_INITIAL_RECOGNITION_MS = 10_000;
/** 基準時間の、盤面のマス1つごとの、置いてある数と列の端の合計を見渡して1マス空きの列を探す時間。 */
export const MAGIC_SQUARE_SPEED_PER_CELL_MS = 1_500;
/** 基準時間の、空きマス1つごとの、入る数を引き算で求め、残っているかを確かめて置く時間。 */
export const MAGIC_SQUARE_SPEED_PER_EMPTY_CELL_MS = 4_000;
/** 基準時間の、組を突き合わせた所1つごとの、空いた列の足してちょうどの組を挙げ、交わる列の組と突き合わせる時間。 */
export const MAGIC_SQUARE_SPEED_PER_STUCK_PLACE_MS = 20_000;
/** 基準時間の、3マス空いた列の組を読んだ所1つごとに足す時間。 */
export const MAGIC_SQUARE_SPEED_PER_TIER3_PLACE_MS = 30_000;
/** 基準時間の、組を突き合わせた所で候補を絞り直した1回ごとの時間。 */
export const MAGIC_SQUARE_SPEED_PER_REWORK_SWEEP_MS = 10_000;
/** 速さが0点になる時間の、基準時間に対する倍率。 */
export const MAGIC_SQUARE_SPEED_ZERO_SCORE_RATIO = 2;

export type MagicSquarePlayScore = PlayScore<
  keyof typeof MAGIC_SQUARE_SCORE_MAXIMUMS
>;

type MagicSquareTimeDeltaInput = {
  elapsedMs: number;
  workload: MagicSquareSolveWorkload;
};

type MagicSquarePlayScoreInput = MagicSquareTimeDeltaInput & {
  correctionCount: number;
};

/** 組を突き合わせた所で候補を絞り直した回数。巡は所ごとに、絞り直した回数に1を足した数。 */
export function countMagicSquareReworkSweeps({
  stuckPlaceCount,
  stuckSweepTotal,
}: MagicSquareSolveWorkload): number {
  return Math.max(0, stuckSweepTotal - stuckPlaceCount);
}

export function calculateMagicSquareSpeedFullScoreMs(
  workload: MagicSquareSolveWorkload,
): number {
  const { cellCount, emptyCellCount, stuckPlaceCount, tier3PlaceCount } =
    workload;
  return (
    MAGIC_SQUARE_SPEED_INITIAL_RECOGNITION_MS +
    cellCount * MAGIC_SQUARE_SPEED_PER_CELL_MS +
    emptyCellCount * MAGIC_SQUARE_SPEED_PER_EMPTY_CELL_MS +
    stuckPlaceCount * MAGIC_SQUARE_SPEED_PER_STUCK_PLACE_MS +
    tier3PlaceCount * MAGIC_SQUARE_SPEED_PER_TIER3_PLACE_MS +
    countMagicSquareReworkSweeps(workload) *
      MAGIC_SQUARE_SPEED_PER_REWORK_SWEEP_MS
  );
}

export function calculateMagicSquareSpeedScoreRule(
  workload: MagicSquareSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateMagicSquareSpeedFullScoreMs(workload),
    MAGIC_SQUARE_SPEED_ZERO_SCORE_RATIO,
  );
}

/** 基準時間に対するクリア時間の差。負なら基準より速い。 */
export function calculateMagicSquareTimeDeltaMs({
  elapsedMs,
  workload,
}: MagicSquareTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateMagicSquareSpeedScoreRule(workload),
  );
}

/**
 * 正確さは置いた数の置き直しで減らす。答えとの照合は使わない。待った・盤面を戻すは押した回数では減らさず、それで外れた数を
 * ほかの外し方と同じに置き直しとして数える（`MagicSquareSessionResult` の `correctionCount`）。
 */
export function calculateMagicSquarePlayScore({
  elapsedMs,
  correctionCount,
  workload,
}: MagicSquarePlayScoreInput): MagicSquarePlayScore {
  const speed = calculateSpeedScore(
    MAGIC_SQUARE_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateMagicSquareSpeedScoreRule(workload),
  );
  const accuracy = subtractWithFloor(
    MAGIC_SQUARE_SCORE_MAXIMUMS.accuracy,
    correctionCount * MAGIC_SQUARE_CORRECTION_PENALTY,
  );
  return sumPlayScore({ speed, accuracy });
}
