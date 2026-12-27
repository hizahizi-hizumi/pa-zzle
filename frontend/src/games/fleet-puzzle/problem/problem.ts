import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { isFleetPuzzleSolved } from "@/games/fleet-puzzle/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** どの問題も答えは1つなので、答えは持たず、決まりを全部満たしたかでクリアを決める。 */
export type FleetPuzzleProblem = {
  board: FleetPuzzleBoard;
};

/** 問題の作り方を変えて、同じ identity から別の問題ができるようになったら上げる。 */
export const FLEET_PUZZLE_GENERATOR_VERSION = "3";

export const fleetPuzzleBoardSizes = [6, 7, 8, 9, 10] as const;

export type FleetPuzzleBoardSize = (typeof fleetPuzzleBoardSizes)[number];

/**
 * 読むモデルの段。低い順に並べる。
 * - `basic`: 数字と、船が斜めにもくっつかないこと。
 * - `shape`: 見えている途中のマスの向き。
 * - `continuation`: 見つけた船があと何マス続くか。船の一覧を使う。
 * - `placement`: 残りの船の置き場所。船の一覧を使う。
 * - `line-filling`: 1つの行か列の中で、残りの船の長さと隻数に合う埋め方。船の一覧を使う。
 * - `one-step`・`two-step`・`three-step`: 頭の中で置き、1〜3手先で数字か形が合わなくなること。
 * - `-fleet` の付くもの: 同じ手数で、残りの船が入りきらなくなること。
 */
export const fleetPuzzleReadingTiers = [
  "basic",
  "shape",
  "continuation",
  "placement",
  "line-filling",
  "one-step",
  "one-step-fleet",
  "two-step",
  "two-step-fleet",
  "three-step",
  "three-step-fleet",
] as const;

export type FleetPuzzleReadingTier = (typeof fleetPuzzleReadingTiers)[number];

/** 候補を作るときに解けるようにする段の上限。 */
export const fleetPuzzleGenerationTiers = [
  "placement",
  "one-step",
  "one-step-fleet",
  "two-step-fleet",
] as const satisfies readonly FleetPuzzleReadingTier[];

export type FleetPuzzleGenerationTier =
  (typeof fleetPuzzleGenerationTiers)[number];

/**
 * 読みが止まったときに見せるマスの選び方。
 * - `any`: 未定のマスから一様に選ぶ。
 * - `ship-first`: 未定の船のマスがあれば、その中から選ぶ。
 * - `any-from-shown`: `any` と同じ選び方だが、最初に盤の一辺の数だけ見せてから始める。
 */
export const fleetPuzzleRevealPolicies = [
  "any",
  "ship-first",
  "any-from-shown",
] as const;

export type FleetPuzzleRevealPolicy =
  (typeof fleetPuzzleRevealPolicies)[number];

/** どれも問題の難易度ではなく、候補が現れる領域を決める。採るかどうかは分析と分類で決める。 */
export type FleetPuzzleGenerationConditions = {
  size: FleetPuzzleBoardSize;
  /** 船の長さを長い順に並べた数字。 */
  fleet: string;
  revealPolicy: FleetPuzzleRevealPolicy;
  hardestTier: FleetPuzzleGenerationTier;
};

/** `seed` は候補番号（レベル × 1,000,000 + そのレベルの流れの中の番号）の10進表記。 */
export type FleetPuzzleProblemIdentity = {
  generatorVersion: typeof FLEET_PUZZLE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: FleetPuzzleGenerationConditions;
};

export type FleetPuzzleRecordedProblemIdentity = RecordedProblemIdentity;

export type FleetPuzzleIdentifiedProblem = {
  problem: FleetPuzzleProblem;
  identity: FleetPuzzleProblemIdentity;
};

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。
 * 見えていないマスの数のほかは、生成時に読むモデルで解いた量。
 * - `stallCount`: 基本の読みだけでは進めず、上の段の読みが要った回数。
 * - `fleetReadingCount`: そのうち船の一覧を使った回数。
 * - `lookaheadCount`: 先読みが要った回数（終盤を除く）。
 * - `deepLookaheadCount`: そのうち2手先が要った回数。
 */
export type FleetPuzzleSolveWorkload = {
  hiddenCellCount: number;
  stallCount: number;
  fleetReadingCount: number;
  lookaheadCount: number;
  deepLookaheadCount: number;
};

export function assertFleetPuzzleProblem({ board }: FleetPuzzleProblem): void {
  if (isFleetPuzzleSolved(board, createInitialFleetPuzzleMarks(board))) {
    throw new RangeError("Fleet Puzzle problem must have a hidden ship");
  }
}

export function isFleetPuzzleBoardSize(
  value: unknown,
): value is FleetPuzzleBoardSize {
  return isOneOf(fleetPuzzleBoardSizes, value);
}

function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.includes(value as T);
}

export function isCurrentFleetPuzzleProblemIdentity(
  value: unknown,
): value is FleetPuzzleProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === FLEET_PUZZLE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isRecordObject(value.conditions) &&
    isFleetPuzzleBoardSize(value.conditions.size) &&
    typeof value.conditions.fleet === "string" &&
    /^[1-9]+$/.test(value.conditions.fleet) &&
    isOneOf(fleetPuzzleRevealPolicies, value.conditions.revealPolicy) &&
    isOneOf(fleetPuzzleGenerationTiers, value.conditions.hardestTier)
  );
}

export function isFleetPuzzleRecordedProblemIdentity(
  value: unknown,
): value is FleetPuzzleRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentFleetPuzzleProblemIdentity,
  });
}

export function isFleetPuzzleSolveWorkload(
  value: unknown,
): value is FleetPuzzleSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.hiddenCellCount) &&
    value.hiddenCellCount > 0 &&
    isNonNegativeInteger(value.stallCount) &&
    isNonNegativeInteger(value.fleetReadingCount) &&
    isNonNegativeInteger(value.lookaheadCount) &&
    isNonNegativeInteger(value.deepLookaheadCount)
  );
}
