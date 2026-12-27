import {
  isNonNegativeFiniteNumber,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** 作り方はどれでも正解なので、答えは持たず、書いた式の値が24かでクリアを決める。 */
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

/** 4つの数と、つなぐ3つの記号。かっこは要る組の分だけ増える。 */
const make24WrittenTokenCounts = [7, 9, 11] as const;

export type Make24WrittenTokenCount = (typeof make24WrittenTokenCounts)[number];

/**
 * 問題を解くのに要る探す量と書く量。
 * - `averageFirstCalculationMisses`: 最初に計算する2つの数と記号を、でたらめな順に1つずつ思い浮かべるとき、24に届くものに当たるまでに外す回数の平均。
 * - `writtenTokenCount`: いちばん気づきやすい作り方を式に書くときの、数・記号・かっこの数。
 */
export type Make24SolveWorkload = {
  formStage: Make24FormStage;
  averageFirstCalculationMisses: number;
  writtenTokenCount: Make24WrittenTokenCount;
};

export function isMake24SolveWorkload(
  value: unknown,
): value is Make24SolveWorkload {
  return (
    isRecordObject(value) &&
    make24FormStages.some((stage) => stage === value.formStage) &&
    isNonNegativeFiniteNumber(value.averageFirstCalculationMisses) &&
    make24WrittenTokenCounts.some((count) => count === value.writtenTokenCount)
  );
}

export type Make24FirstCalculationCounts = {
  /** 最初の計算のうち、残る数でまだ24にできるものの数。 */
  reachableFirstCalculationCount: number;
  /** 選べる最初の計算の数。残る数が同じ計算は1つに数える。 */
  firstCalculationCount: number;
};

export function measureMake24AverageFirstCalculationMisses({
  reachableFirstCalculationCount,
  firstCalculationCount,
}: Make24FirstCalculationCounts): number {
  return (
    (firstCalculationCount - reachableFirstCalculationCount) /
    (reachableFirstCalculationCount + 1)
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
