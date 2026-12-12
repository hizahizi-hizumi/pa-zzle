import type { NurikabeSolveWorkload } from "@/games/nurikabe/problem/problem";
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

export const NURIKABE_SCORE_MAXIMUMS = {
  accuracy: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"accuracy" | "speed">;

/** 海を消したマス1つごとの減点。消し方（押す・なぞる・待った・盤面を戻す）で重さを変えない。 */
export const NURIKABE_SEA_ERASURE_PENALTY = 5;

/**
 * 基準時間は問題の作業量から求め、レベルからは決めない。
 * 塗る海1マスは塗る手間とそのマスを海と決める読み、段1つは次に決められるマスを探し直す読み、
 * 上の段1つは盤の広い範囲を同時に考える読み（つながりの急所・島の形・仮置き）の上乗せに当てる。
 * 島の印は付けなくても解けるので、印を付ける手間は入れない。
 */
export const NURIKABE_SPEED_INITIAL_RECOGNITION_MS = 15_000;
export const NURIKABE_SPEED_PER_SEA_CELL_MS = 2_000;
export const NURIKABE_SPEED_PER_ROUND_MS = 2_000;
export const NURIKABE_SPEED_PER_HARD_ROUND_MS = 6_000;

/** 速さが0点になる時間の、基準時間に対する倍率。 */
export const NURIKABE_SPEED_ZERO_SCORE_RATIO = 2;

export type NurikabePlayScore = PlayScore<keyof typeof NURIKABE_SCORE_MAXIMUMS>;

type NurikabeTimeDeltaInput = {
  elapsedMs: number;
  workload: NurikabeSolveWorkload;
};

type NurikabePlayScoreInput = NurikabeTimeDeltaInput & {
  seaErasureCount: number;
};

export function calculateNurikabeSpeedFullScoreMs({
  seaCellCount,
  roundCount,
  hardRoundCount,
}: NurikabeSolveWorkload): number {
  return (
    NURIKABE_SPEED_INITIAL_RECOGNITION_MS +
    Math.max(0, seaCellCount) * NURIKABE_SPEED_PER_SEA_CELL_MS +
    Math.max(0, roundCount) * NURIKABE_SPEED_PER_ROUND_MS +
    Math.max(0, hardRoundCount) * NURIKABE_SPEED_PER_HARD_ROUND_MS
  );
}

export function calculateNurikabeSpeedScoreRule(
  workload: NurikabeSolveWorkload,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateNurikabeSpeedFullScoreMs(workload),
    NURIKABE_SPEED_ZERO_SCORE_RATIO,
  );
}

/** 基準時間に対するクリア時間の差。負なら基準より速い。 */
export function calculateNurikabeTimeDeltaMs({
  elapsedMs,
  workload,
}: NurikabeTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateNurikabeSpeedScoreRule(workload),
  );
}

/** 正確さは海を消したマスの数だけで減点する。答えとの照合と、島の印の使い方は使わない。 */
export function calculateNurikabePlayScore({
  elapsedMs,
  seaErasureCount,
  workload,
}: NurikabePlayScoreInput): NurikabePlayScore {
  const accuracy = subtractWithFloor(
    NURIKABE_SCORE_MAXIMUMS.accuracy,
    seaErasureCount * NURIKABE_SEA_ERASURE_PENALTY,
  );

  const speed = calculateSpeedScore(
    NURIKABE_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateNurikabeSpeedScoreRule(workload),
  );

  return sumPlayScore({ accuracy, speed });
}
