import {
  assertHitofudePuzzleBoard,
  type HitofudePuzzleBoard,
} from "@/games/hitofude-puzzle/puzzle/board";
import { areHitofudePuzzleOpenCellsConnected } from "@/games/hitofude-puzzle/puzzle/rules";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

export type HitofudePuzzleProblem = HitofudePuzzleBoard;

export const hitofudePuzzleBoardSizes = [5, 6, 7, 8] as const;

export type HitofudePuzzleBoardSize = (typeof hitofudePuzzleBoardSizes)[number];

export const hitofudePuzzleTargetLookaheadLoads = [0, 2, 4] as const;

export type HitofudePuzzleTargetLookaheadLoad =
  (typeof hitofudePuzzleTargetLookaheadLoads)[number];

export const HITOFUDE_PUZZLE_GENERATOR_VERSION = "3";

export type HitofudePuzzleGenerationConditions = {
  size: HitofudePuzzleBoardSize;
  targetLookaheadLoad: HitofudePuzzleTargetLookaheadLoad;
};

export type HitofudePuzzleProblemIdentity = {
  generatorVersion: typeof HITOFUDE_PUZZLE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: HitofudePuzzleGenerationConditions;
};

export type HitofudePuzzleRecordedProblemIdentity = RecordedProblemIdentity;

export type HitofudePuzzleIdentifiedProblem = {
  problem: HitofudePuzzleProblem;
  identity: HitofudePuzzleProblemIdentity;
};

export type HitofudePuzzleSolveWorkload = {
  openCellCount: number;
  assumptionCount: number;
  refutationStepCount: number;
  longestRefutationLength: number;
  fatalBranchCount: number;
};

export function isHitofudePuzzleSolveWorkload(
  value: unknown,
): value is HitofudePuzzleSolveWorkload {
  if (!isRecordObject(value)) {
    return false;
  }

  const {
    openCellCount,
    assumptionCount,
    refutationStepCount,
    longestRefutationLength,
    fatalBranchCount,
  } = value;
  return (
    isPositiveInteger(openCellCount) &&
    isNonNegativeInteger(assumptionCount) &&
    isNonNegativeInteger(refutationStepCount) &&
    isNonNegativeInteger(longestRefutationLength) &&
    isNonNegativeInteger(fatalBranchCount) &&
    longestRefutationLength <= refutationStepCount
  );
}

export function isHitofudePuzzleWorkloadOfIdentity(
  workload: HitofudePuzzleSolveWorkload,
  identity: HitofudePuzzleProblemIdentity,
): boolean {
  const { size } = identity.conditions;
  return workload.openCellCount <= size * size;
}

export function createHitofudePuzzleProblemIdentity(
  size: HitofudePuzzleBoardSize,
  targetLookaheadLoad: HitofudePuzzleTargetLookaheadLoad,
  candidateIndex: number,
): HitofudePuzzleProblemIdentity {
  return {
    generatorVersion: HITOFUDE_PUZZLE_GENERATOR_VERSION,
    seed: `hp-${size}-t${targetLookaheadLoad}-${candidateIndex}`,
    conditions: { size, targetLookaheadLoad },
  };
}

export function isHitofudePuzzleBoardSize(
  value: unknown,
): value is HitofudePuzzleBoardSize {
  return hitofudePuzzleBoardSizes.some((size) => size === value);
}

export function isHitofudePuzzleTargetLookaheadLoad(
  value: unknown,
): value is HitofudePuzzleTargetLookaheadLoad {
  return hitofudePuzzleTargetLookaheadLoads.some((count) => count === value);
}

export function assertHitofudePuzzleProblem(
  problem: HitofudePuzzleProblem,
): void {
  assertHitofudePuzzleBoard(problem);
  if (!areHitofudePuzzleOpenCellsConnected(problem)) {
    throw new Error("Hitofude puzzle open cells must be connected");
  }
}

export function isCurrentHitofudePuzzleProblemIdentity(
  value: unknown,
): value is HitofudePuzzleProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }

  const { size, targetLookaheadLoad } = value.conditions;
  return (
    value.generatorVersion === HITOFUDE_PUZZLE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isHitofudePuzzleBoardSize(size) &&
    isHitofudePuzzleTargetLookaheadLoad(targetLookaheadLoad)
  );
}

export function isHitofudePuzzleRecordedProblemIdentity(
  value: unknown,
): value is HitofudePuzzleRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: HITOFUDE_PUZZLE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentHitofudePuzzleProblemIdentity,
  });
}
