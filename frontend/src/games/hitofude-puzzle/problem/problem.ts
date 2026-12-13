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

/**
 * 解の道は持たない。クリアは規則で判定し（`isHitofudePuzzleSolved`）、問題は一意解なので解との照合は要らない。
 */
export type HitofudePuzzleProblem = HitofudePuzzleBoard;

export const hitofudePuzzleBoardSizes = [5, 6, 7, 8] as const;

export type HitofudePuzzleBoardSize = (typeof hitofudePuzzleBoardSizes)[number];

/**
 * 生成器へ渡す、先読みの重さ（`measureHitofudePuzzleLookaheadLoad`）の目標。一意解に着いた後も、人間向け解法器で
 * 測った先読みの重さがこれに届くまで穴を動かし続ける。0 なら一意解に着いた盤面をそのまま採る。
 * 難易度の判定条件ではなく、候補の分布を上のレベルへ寄せる生成条件。
 */
export const hitofudePuzzleTargetLookaheadLoads = [0, 2, 4] as const;

export type HitofudePuzzleTargetLookaheadLoad =
  (typeof hitofudePuzzleTargetLookaheadLoads)[number];

/** 生成手順を変えて同じ identity から別の問題ができるようになったら上げる。 */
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
    // 条件ごとに別の系列になるよう条件を含める。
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

/**
 * 一意解であることは探索を要するので、ここでは確かめない（問題集の生成と検証で確かめる）。
 */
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
