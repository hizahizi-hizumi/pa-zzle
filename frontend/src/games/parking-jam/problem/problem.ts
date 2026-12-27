import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  type ParkingJamBoard,
  type ParkingJamMove,
  type ParkingJamVehicleId,
  validateParkingJamBoard,
} from "@/games/parking-jam/puzzle/board";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

export const PARKING_JAM_GENERATOR_VERSION = "2";

export type ParkingJamGenerationConditions = {
  width: number;
  height: number;
  vehicleCount: number;
  roadOpeningCount: number;
  roadOpeningSpan: number;
  fixedAreaCount: number;
  fixedAreaLength: number;
  blockingPlacementProbability: number;
};

export type ParkingJamProblem = {
  board: ParkingJamBoard;
};

export function assertParkingJamProblem(problem: ParkingJamProblem): void {
  validateParkingJamBoard(problem.board);
}

export type ParkingJamProblemIdentity = {
  generatorVersion: typeof PARKING_JAM_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: ParkingJamGenerationConditions;
  generationAttempt: number;
};

export type ParkingJamIdentifiedProblem = {
  problem: ParkingJamProblem;
  identity: ParkingJamProblemIdentity;
};

function isUnitInterval(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

export function isCurrentParkingJamProblemIdentity(
  value: unknown,
): value is ParkingJamProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }

  const { conditions } = value;
  return (
    value.generatorVersion === PARKING_JAM_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isPositiveInteger(conditions.width) &&
    isPositiveInteger(conditions.height) &&
    isPositiveInteger(conditions.vehicleCount) &&
    isPositiveInteger(conditions.roadOpeningCount) &&
    isPositiveInteger(conditions.roadOpeningSpan) &&
    isNonNegativeInteger(conditions.fixedAreaCount) &&
    isPositiveInteger(conditions.fixedAreaLength) &&
    isUnitInterval(conditions.blockingPlacementProbability) &&
    isPositiveInteger(value.generationAttempt)
  );
}

/** 旧版の記録でも採点に必要な車両数を保持する。 */
export type ParkingJamRecordedProblemIdentity = RecordedProblemIdentity<{
  vehicleCount: number;
}>;

export function isParkingJamRecordedProblemIdentity(
  value: unknown,
): value is ParkingJamRecordedProblemIdentity {
  return (
    isRecordedProblemIdentity(value, {
      generatorVersion: PARKING_JAM_GENERATOR_VERSION,
      isProblemIdentity: isCurrentParkingJamProblemIdentity,
    }) && isPositiveInteger(value.conditions.vehicleCount)
  );
}

export type ParkingJamSolvabilityAnalysis = {
  status: "solvable" | "unsolvable";
  solution: readonly ParkingJamMove[];
  removalLayers: readonly (readonly ParkingJamVehicleId[])[];
};
