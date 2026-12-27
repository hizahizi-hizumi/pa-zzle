import { isNonEmptyString, isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  type NanpureTechnique,
  nanpureTechniques,
} from "@/games/nanpure/problem/technique";
import {
  assertNanpureBoard,
  type NanpureBoard,
  type NanpureSolution,
} from "@/games/nanpure/puzzle/board";
import { isNanpureSolved } from "@/games/nanpure/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

export type NanpureProblem = {
  clues: NanpureBoard;
  solution: NanpureSolution;
};

export function assertNanpureProblem(problem: NanpureProblem): void {
  assertNanpureBoard(problem.clues);
  assertNanpureBoard(problem.solution);

  if (!isNanpureSolved(problem.solution)) {
    throw new Error("Nanpure problem solution must be a solved board");
  }

  const cluesMatchSolution = problem.clues.every(
    (cell, cellIndex) => cell === null || cell === problem.solution[cellIndex],
  );
  if (!cluesMatchSolution) {
    throw new Error("Nanpure problem clues must match its solution");
  }
}

export const NANPURE_GENERATOR_VERSION = "2";

export type NanpureGenerationConditions = {
  removalTechniqueLimit: NanpureTechnique | null;
};

export type NanpureProblemIdentity = {
  generatorVersion: typeof NANPURE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: NanpureGenerationConditions;
};

export type NanpureRecordedProblemIdentity = RecordedProblemIdentity;

export type NanpureIdentifiedProblem = {
  problem: NanpureProblem;
  identity: NanpureProblemIdentity;
};

export function createNanpureProblemIdentity(
  removalTechniqueLimit: NanpureTechnique | null,
  candidateIndex: number,
): NanpureProblemIdentity {
  return {
    generatorVersion: NANPURE_GENERATOR_VERSION,
    // seed は条件ごとに別の系列になるよう条件を含める。
    seed: `np-${removalTechniqueLimit ?? "uniqueness"}-${candidateIndex}`,
    conditions: { removalTechniqueLimit },
  };
}

export function isCurrentNanpureProblemIdentity(
  value: unknown,
): value is NanpureProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { removalTechniqueLimit } = value.conditions;
  return (
    value.generatorVersion === NANPURE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    (removalTechniqueLimit === null ||
      nanpureTechniques.some(
        (technique) => technique === removalTechniqueLimit,
      ))
  );
}

export function isNanpureRecordedProblemIdentity(
  value: unknown,
): value is NanpureRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: NANPURE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentNanpureProblemIdentity,
  });
}
