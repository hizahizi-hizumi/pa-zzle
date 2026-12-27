import {
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  assertNurikabeClueGrid,
  type NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** 答えはどの問題も1つで、クリアはルールで判定するので、答えを持たない。 */
export type NurikabeProblem = NurikabeClueGrid;

/** identity の形か盤の文字列の書き方を変え、同じ identity から別の問題ができるようになったら上げる。盤の文字列だけで問題が決まるので、生成や分類を変えても同じ盤は同じ問題になる。 */
export const NURIKABE_GENERATOR_VERSION = "2";

export type NurikabeGenerationConditions = {
  width: number;
  height: number;
};

export type NurikabeProblemIdentity = {
  generatorVersion: typeof NURIKABE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: NurikabeGenerationConditions;
};

export type NurikabeSolveWorkload = {
  seaCellCount: number;
  roundCount: number;
  hardRoundCount: number;
};

export type NurikabeReadingWorkload = Pick<
  NurikabeSolveWorkload,
  "roundCount" | "hardRoundCount"
>;

export type NurikabeRecordedProblemIdentity = RecordedProblemIdentity;

export type NurikabeIdentifiedProblem = {
  problem: NurikabeProblem;
  identity: NurikabeProblemIdentity;
};

function sumClues({ clues }: NurikabeProblem): number {
  return clues.reduce<number>((total, clue) => total + (clue ?? 0), 0);
}

export function assertNurikabeProblem(problem: NurikabeProblem): void {
  assertNurikabeClueGrid(problem);
  if (problem.clues.every((clue) => clue === null)) {
    throw new RangeError("Nurikabe problem must have a clue");
  }
  if (sumClues(problem) >= problem.width * problem.height) {
    throw new RangeError("Nurikabe islands must leave a sea cell");
  }
}

export function getNurikabeSolveWorkload(
  problem: NurikabeProblem,
  reading: NurikabeReadingWorkload,
): NurikabeSolveWorkload {
  return {
    // 庭のマスの数は数字の合計なので、答えを解かずに求まる。
    seaCellCount: problem.width * problem.height - sumClues(problem),
    roundCount: reading.roundCount,
    hardRoundCount: reading.hardRoundCount,
  };
}

export function isCurrentNurikabeProblemIdentity(
  value: unknown,
): value is NurikabeProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }

  const { width, height } = value.conditions;
  return (
    value.generatorVersion === NURIKABE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isPositiveInteger(width) &&
    isPositiveInteger(height)
  );
}

export function isNurikabeRecordedProblemIdentity(
  value: unknown,
): value is NurikabeRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: NURIKABE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentNurikabeProblemIdentity,
  });
}

export function isNurikabeSolveWorkload(
  value: unknown,
): value is NurikabeSolveWorkload {
  return (
    isRecordObject(value) &&
    isPositiveInteger(value.seaCellCount) &&
    isPositiveInteger(value.roundCount) &&
    isNonNegativeInteger(value.hardRoundCount) &&
    value.hardRoundCount <= value.roundCount
  );
}
