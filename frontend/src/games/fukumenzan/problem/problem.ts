import {
  assertFukumenzanEquation,
  type FukumenzanEquation,
} from "@/games/fukumenzan/puzzle/equation";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import { isRecordObject } from "@/lib/type-guards";

export type FukumenzanProblem = FukumenzanEquation;

export const FUKUMENZAN_PROBLEM_LETTERS = "ABCDEFGHJKLMNPRTUVWXY";

export const FUKUMENZAN_GENERATOR_VERSION = "1";

export type FukumenzanGenerationConditions = {
  addendLengths: readonly number[];
};

export type FukumenzanProblemIdentity = {
  generatorVersion: typeof FUKUMENZAN_GENERATOR_VERSION;
  seed: string;
  conditions: FukumenzanGenerationConditions;
};

export type FukumenzanRecordedProblemIdentity = RecordedProblemIdentity;

export type FukumenzanIdentifiedProblem = {
  problem: FukumenzanProblem;
  identity: FukumenzanProblemIdentity;
};

export function formatFukumenzanEquation({
  addends,
  result,
}: FukumenzanEquation): string {
  return `${addends.join("+")}=${result}`;
}

export function parseFukumenzanEquation(
  text: string,
): FukumenzanEquation | null {
  const match = /^([A-Z]+(?:\+[A-Z]+)+)=([A-Z]+)$/.exec(text);
  if (!match) {
    return null;
  }
  return { addends: match[1]!.split("+"), result: match[2]! };
}

export function createFukumenzanProblemIdentity(
  problem: FukumenzanProblem,
): FukumenzanProblemIdentity {
  return {
    generatorVersion: FUKUMENZAN_GENERATOR_VERSION,
    seed: formatFukumenzanEquation(problem),
    conditions: {
      addendLengths: problem.addends.map((addend) => addend.length),
    },
  };
}

export function assertFukumenzanProblem(problem: FukumenzanProblem): void {
  assertFukumenzanEquation(problem);
  const usesOnlyProblemLetters = [...problem.addends, problem.result].every(
    (word) =>
      [...word].every((letter) => FUKUMENZAN_PROBLEM_LETTERS.includes(letter)),
  );
  if (!usesOnlyProblemLetters) {
    throw new RangeError(
      `Fukumenzan problem must use only ${FUKUMENZAN_PROBLEM_LETTERS}`,
    );
  }
}

function isValidProblem(problem: FukumenzanProblem): boolean {
  try {
    assertFukumenzanProblem(problem);
    return true;
  } catch {
    return false;
  }
}

export function isCurrentFukumenzanProblemIdentity(
  value: unknown,
): value is FukumenzanProblemIdentity {
  if (
    !isRecordObject(value) ||
    value.generatorVersion !== FUKUMENZAN_GENERATOR_VERSION ||
    typeof value.seed !== "string" ||
    !isRecordObject(value.conditions)
  ) {
    return false;
  }
  const problem = parseFukumenzanEquation(value.seed);
  if (problem === null || !isValidProblem(problem)) {
    return false;
  }
  const { addendLengths } = value.conditions;
  const expectedLengths =
    createFukumenzanProblemIdentity(problem).conditions.addendLengths;
  return (
    Array.isArray(addendLengths) &&
    addendLengths.length === expectedLengths.length &&
    addendLengths.every((length, index) => length === expectedLengths[index])
  );
}

export function isFukumenzanRecordedProblemIdentity(
  value: unknown,
): value is FukumenzanRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: FUKUMENZAN_GENERATOR_VERSION,
    isProblemIdentity: isCurrentFukumenzanProblemIdentity,
  });
}

function listPermutations<T>(values: readonly T[]): T[][] {
  if (values.length <= 1) {
    return [[...values]];
  }
  return values.flatMap((value, index) =>
    listPermutations(values.toSpliced(index, 1)).map((rest) => [
      value,
      ...rest,
    ]),
  );
}

export function getFukumenzanSameProblemKey({
  addends,
  result,
}: FukumenzanProblem): string {
  const keys = listPermutations(addends).map((ordered) => {
    const relabeled = new Map<string, string>();
    function relabel(word: string): string {
      return [...word]
        .map((letter) => {
          if (!relabeled.has(letter)) {
            relabeled.set(letter, String.fromCharCode(65 + relabeled.size));
          }
          return relabeled.get(letter)!;
        })
        .join("");
    }
    const relabeledAddends = ordered.map(relabel);
    return formatFukumenzanEquation({
      addends: relabeledAddends,
      result: relabel(result),
    });
  });
  return keys.toSorted()[0]!;
}
