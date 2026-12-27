import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  assertNumberSnakeBoard,
  type NumberSnakeBoard,
} from "@/games/number-snake/puzzle/board";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** 答えは持たない。クリアは決まりを満たしたかで決める。 */
export type NumberSnakeProblem = {
  board: NumberSnakeBoard;
};

export const NUMBER_SNAKE_GENERATOR_VERSION = "1";

export const numberSnakeBoardSizes = [5, 6, 7, 8] as const;

export type NumberSnakeBoardSize = (typeof numberSnakeBoardSizes)[number];

export const NUMBER_SNAKE_MAXIMUM_BOARD_SIZE = 8;

/** 数字を隠していくときに残す割合の下限。`0` は、答えが1つに決まる限り隠す。 */
export const numberSnakeKeepRatios = [
  0, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65,
] as const;

/** 続けて隠してよい数字の個数の上限。`null` は上限なし。 */
export const numberSnakeHiddenRunLimits = [2, 3, 4, 5, 6, 8, null] as const;

/** 候補が現れる領域を決める条件で、問題の難易度ではない。 */
export type NumberSnakeGenerationConditions = {
  size: NumberSnakeBoardSize;
  keepRatio: (typeof numberSnakeKeepRatios)[number];
  hiddenRunLimit: (typeof numberSnakeHiddenRunLimits)[number];
};

/** `seed` は候補番号の10進表記。 */
export type NumberSnakeProblemIdentity = {
  generatorVersion: typeof NUMBER_SNAKE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: NumberSnakeGenerationConditions;
};

export type NumberSnakeRecordedProblemIdentity = RecordedProblemIdentity;

export type NumberSnakeIdentifiedProblem = {
  problem: NumberSnakeProblem;
  identity: NumberSnakeProblemIdentity;
};

/** 始めたときの盤面から数えられる、問題の特徴。 */
export type NumberSnakeProblemFeatures = {
  size: number;
  givenCount: number;
  /** 続けて見えない数字の、いちばん長い並びの個数。 */
  longestHiddenRunLength: number;
};

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。
 * 置く数字の数のほかは、軽い読みから順に当てて解いたときの量。
 */
export type NumberSnakeSolveWorkload = {
  hiddenNumberCount: number;
  /** 数字の側からは決まらず、マスに入る数字から決めた回数。 */
  cellReadingCount: number;
  /** 仮に置くとすぐ行き詰まることから決めた回数。 */
  immediateContradictionCount: number;
  /** 仮に置いた先をたどって決めた回数。 */
  lookaheadCount: number;
  /** 先をたどる間に頭に置いた数字の合計。 */
  heldNumberCount: number;
};

export function assertNumberSnakeProblem({ board }: NumberSnakeProblem): void {
  assertNumberSnakeBoard(board);

  if (board.size > NUMBER_SNAKE_MAXIMUM_BOARD_SIZE) {
    throw new RangeError(
      `Number Snake board must be at most ${NUMBER_SNAKE_MAXIMUM_BOARD_SIZE}×${NUMBER_SNAKE_MAXIMUM_BOARD_SIZE}`,
    );
  }

  if (!board.givens.includes(null)) {
    throw new RangeError("Number Snake board must have a number to place");
  }
}

function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.includes(value as T);
}

export function isCurrentNumberSnakeProblemIdentity(
  value: unknown,
): value is NumberSnakeProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }
  const { conditions } = value;
  return (
    value.generatorVersion === NUMBER_SNAKE_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isOneOf(numberSnakeBoardSizes, conditions.size) &&
    isOneOf(numberSnakeKeepRatios, conditions.keepRatio) &&
    isOneOf(numberSnakeHiddenRunLimits, conditions.hiddenRunLimit)
  );
}

export function isNumberSnakeRecordedProblemIdentity(
  value: unknown,
): value is NumberSnakeRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentNumberSnakeProblemIdentity,
  });
}

export function isNumberSnakeSolveWorkload(
  value: unknown,
): value is NumberSnakeSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.hiddenNumberCount) &&
    value.hiddenNumberCount > 0 &&
    // 1と最後の数字は必ず見せる。
    value.hiddenNumberCount <=
      NUMBER_SNAKE_MAXIMUM_BOARD_SIZE * NUMBER_SNAKE_MAXIMUM_BOARD_SIZE - 2 &&
    isNonNegativeInteger(value.cellReadingCount) &&
    isNonNegativeInteger(value.immediateContradictionCount) &&
    isNonNegativeInteger(value.lookaheadCount) &&
    isNonNegativeInteger(value.heldNumberCount)
  );
}
