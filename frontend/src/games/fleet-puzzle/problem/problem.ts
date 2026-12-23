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
import { isNonEmptyString, isRecordObject } from "@/lib/type-guards";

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
