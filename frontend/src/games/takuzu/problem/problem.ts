import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  type TakuzuTechnique,
  takuzuTechniques,
} from "@/games/takuzu/problem/technique";
import {
  assertTakuzuBoard,
  type TakuzuBoard,
} from "@/games/takuzu/puzzle/board";
import { isTakuzuSolved } from "@/games/takuzu/puzzle/rules";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

export type TakuzuProblem = {
  givens: TakuzuBoard;
  solution: TakuzuBoard;
};

export const TAKUZU_BOARD_SIZE = 8;

/** 生成手順を変えて同じ identity から別の問題ができるようになったら上げる。 */
export const TAKUZU_GENERATOR_VERSION = "1";

/**
 * - `removalTechniqueLimit`: 初期配置を減らすとき、解き切れることを保つのに使ってよい最も深い手筋。
 *   `null` なら手筋で解き切れることは保たず、一意解であることだけを保つ（評価可能範囲の外の問題も作る）。
 *   生成された問題の難易度はこの値で決めず、できた問題を分析して決める。
 * - `extraGivenCount`: 減らし切った初期配置へ、解から戻すマスの数。初期配置が多めの問題を作るのに使う。
 */
export type TakuzuGenerationConditions = {
  size: typeof TAKUZU_BOARD_SIZE;
  removalTechniqueLimit: TakuzuTechnique | null;
  extraGivenCount: number;
};

export type TakuzuProblemIdentity = {
  generatorVersion: typeof TAKUZU_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: TakuzuGenerationConditions;
};

export type TakuzuSolveWorkload = {
  emptyCellCount: number;
  roundCount: number;
  lineReadingRoundCount: number;
};

export type TakuzuRecordedProblemIdentity = RecordedProblemIdentity;

export type TakuzuIdentifiedProblem = {
  problem: TakuzuProblem;
  identity: TakuzuProblemIdentity;
};

export function createTakuzuProblemIdentity(
  removalTechniqueLimit: TakuzuTechnique | null,
  extraGivenCount: number,
  candidateIndex: number,
): TakuzuProblemIdentity {
  return {
    generatorVersion: TAKUZU_GENERATOR_VERSION,
    seed: `tk-${removalTechniqueLimit ?? "uniqueness"}-${extraGivenCount}-${candidateIndex}`,
    conditions: {
      size: TAKUZU_BOARD_SIZE,
      removalTechniqueLimit,
      extraGivenCount,
    },
  };
}

export function assertTakuzuProblem(problem: TakuzuProblem): void {
  assertTakuzuBoard(problem.givens);
  assertTakuzuBoard(problem.solution);

  if (problem.givens.size !== problem.solution.size) {
    throw new RangeError("Takuzu givens and solution must share a board size");
  }

  if (!isTakuzuSolved(problem.solution)) {
    throw new Error("Takuzu solution must satisfy every rule");
  }

  const contradictsSolution = problem.givens.cells.some(
    function contradicts(cell, cellIndex) {
      return cell !== null && cell !== problem.solution.cells[cellIndex];
    },
  );
  if (contradictsSolution) {
    throw new Error("Takuzu givens must agree with the solution");
  }
}

function isRemovalTechniqueLimit(
  value: unknown,
): value is TakuzuTechnique | null {
  return (
    value === null || takuzuTechniques.some((technique) => technique === value)
  );
}

export function isCurrentTakuzuProblemIdentity(
  value: unknown,
): value is TakuzuProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }

  const { size, removalTechniqueLimit, extraGivenCount } = value.conditions;
  return (
    value.generatorVersion === TAKUZU_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    size === TAKUZU_BOARD_SIZE &&
    isRemovalTechniqueLimit(removalTechniqueLimit) &&
    isNonNegativeInteger(extraGivenCount)
  );
}

export function isTakuzuRecordedProblemIdentity(
  value: unknown,
): value is TakuzuRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: TAKUZU_GENERATOR_VERSION,
    isProblemIdentity: isCurrentTakuzuProblemIdentity,
  });
}

export function isTakuzuSolveWorkload(
  value: unknown,
): value is TakuzuSolveWorkload {
  if (!isRecordObject(value)) {
    return false;
  }

  const { emptyCellCount, roundCount, lineReadingRoundCount } = value;
  return (
    isNonNegativeInteger(emptyCellCount) &&
    emptyCellCount > 0 &&
    emptyCellCount <= TAKUZU_BOARD_SIZE * TAKUZU_BOARD_SIZE &&
    isNonNegativeInteger(roundCount) &&
    roundCount > 0 &&
    roundCount <= emptyCellCount &&
    isNonNegativeInteger(lineReadingRoundCount) &&
    lineReadingRoundCount <= roundCount
  );
}
