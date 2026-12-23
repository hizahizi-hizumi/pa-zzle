import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { isFleetPuzzleSolved } from "@/games/fleet-puzzle/puzzle/rules";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** どの問題も答えは1つなので、答えは持たず、決まりを全部満たしたかでクリアを決める。 */
export type FleetPuzzleProblem = {
  board: FleetPuzzleBoard;
};

/** 問題の作り方を変えて、同じ identity から別の問題ができるようになったら上げる。 */
export const FLEET_PUZZLE_GENERATOR_VERSION = "1";

export const fleetPuzzleBoardSizes = [6, 7, 8, 9, 10] as const;

export type FleetPuzzleBoardSize = (typeof fleetPuzzleBoardSizes)[number];

export type FleetPuzzleGenerationConditions = {
  size: FleetPuzzleBoardSize;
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

/** 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。 */
export type FleetPuzzleSolveWorkload = {
  hiddenCellCount: number;
};

export function assertFleetPuzzleProblem({ board }: FleetPuzzleProblem): void {
  if (isFleetPuzzleSolved(board, createInitialFleetPuzzleMarks(board))) {
    throw new RangeError("Fleet Puzzle problem must have a hidden ship");
  }
}

export function isFleetPuzzleBoardSize(
  value: unknown,
): value is FleetPuzzleBoardSize {
  return fleetPuzzleBoardSizes.some((size) => size === value);
}

export function isCurrentFleetPuzzleProblemIdentity(
  value: unknown,
): value is FleetPuzzleProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === FLEET_PUZZLE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isRecordObject(value.conditions) &&
    isFleetPuzzleBoardSize(value.conditions.size)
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
    value.hiddenCellCount > 0
  );
}
