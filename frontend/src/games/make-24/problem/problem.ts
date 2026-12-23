import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/cards";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isNonNegativeFiniteNumber,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** 作り方はどれでも正解なので、答えは持たず、最後の1枚が24かでクリアを決める。 */
export type Make24Problem = {
  numbers: readonly number[];
};

export const MAKE_24_GENERATOR_VERSION = "1";

export const MAKE_24_MAXIMUM_NUMBER = 13;

/** `seed` は、小さい順に並べた4つの数を `.` でつないだ文字列。 */
export type Make24ProblemIdentity = {
  generatorVersion: typeof MAKE_24_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: Readonly<Record<string, never>>;
};

const make24FormStages = [1, 2, 3, 4, 5] as const;

/** いちばん気づきやすい作り方が、見慣れた形からどれだけ意外な数を通るか。大きいほど意外。 */
export type Make24FormStage = (typeof make24FormStages)[number];

/**
 * 問題を解くのに要る探す量。
 * - `averageFirstMoveMisses`: 1手目をでたらめな順に1つずつ試すとき、24に届く手に当たるまでに外す回数の平均。
 */
export type Make24SolveWorkload = {
  formStage: Make24FormStage;
  averageFirstMoveMisses: number;
};

export function isMake24SolveWorkload(
  value: unknown,
): value is Make24SolveWorkload {
  return (
    isRecordObject(value) &&
    make24FormStages.some((stage) => stage === value.formStage) &&
    isNonNegativeFiniteNumber(value.averageFirstMoveMisses)
  );
}

export type Make24FirstMoveCounts = {
  /** 1手目のうち、まだ24にできる手の数。 */
  reachableFirstMoveCount: number;
  /** 選べる1手目の数。残る数が同じ手は1つに数える。 */
  firstMoveCount: number;
};

export function measureMake24AverageFirstMoveMisses({
  reachableFirstMoveCount,
  firstMoveCount,
}: Make24FirstMoveCounts): number {
  return (
    (firstMoveCount - reachableFirstMoveCount) / (reachableFirstMoveCount + 1)
  );
}

export type Make24RecordedProblemIdentity = RecordedProblemIdentity;

export type Make24IdentifiedProblem = {
  problem: Make24Problem;
  identity: Make24ProblemIdentity;
};

const numberSeparator = ".";

function hasValidNumbers(numbers: readonly number[]): boolean {
  return (
    numbers.length === MAKE_24_CARD_COUNT &&
    numbers.every(
      (number, index) =>
        isPositiveInteger(number) &&
        number <= MAKE_24_MAXIMUM_NUMBER &&
        number >= (numbers[index - 1] ?? 0),
    )
  );
}

export function assertMake24Problem({ numbers }: Make24Problem): void {
  if (!hasValidNumbers(numbers)) {
    throw new RangeError(
      `Make 24 problem must have ${MAKE_24_CARD_COUNT} ascending numbers from 1 to ${MAKE_24_MAXIMUM_NUMBER}`,
    );
  }
}

export function createMake24ProblemIdentity({
  numbers,
}: Make24Problem): Make24ProblemIdentity {
  return {
    generatorVersion: MAKE_24_GENERATOR_VERSION,
    seed: numbers.join(numberSeparator),
    conditions: {},
  };
}

function isMake24ProblemSeed(seed: unknown): seed is ProblemSeed {
  if (typeof seed !== "string") {
    return false;
  }
  const numbers = seed.split(numberSeparator).map(Number);
  return hasValidNumbers(numbers) && numbers.join(numberSeparator) === seed;
}

export function isCurrentMake24ProblemIdentity(
  value: unknown,
): value is Make24ProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === MAKE_24_GENERATOR_VERSION &&
    isMake24ProblemSeed(value.seed) &&
    isRecordObject(value.conditions) &&
    Object.keys(value.conditions).length === 0
  );
}

export function isMake24RecordedProblemIdentity(
  value: unknown,
): value is Make24RecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: MAKE_24_GENERATOR_VERSION,
    isProblemIdentity: isCurrentMake24ProblemIdentity,
  });
}
