import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** どの問題も答えは1つなので、答えは持たず、決まりを全部満たしたかでクリアを決める。 */
export type PearlLoopProblem = {
  board: PearlLoopBoard;
};

/** 問題集の作り方を変えて、同じ identity から別の問題ができるようになったら上げる。 */
export const PEARL_LOOP_GENERATOR_VERSION = "1";

const MAXIMUM_COLUMNS = 8;
const MAXIMUM_ROWS = 10;
/** 輪を作れるいちばん小さい盤面の一辺と、輪のいちばん少ない糸の数。 */
const MINIMUM_SIDE = 2;
const MINIMUM_THREAD_COUNT = 4;

export type PearlLoopGenerationConditions = {
  columns: number;
  rows: number;
};

/** `seed` は候補番号の10進表記。 */
export type PearlLoopProblemIdentity = {
  generatorVersion: typeof PEARL_LOOP_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: PearlLoopGenerationConditions;
};

export type PearlLoopRecordedProblemIdentity = RecordedProblemIdentity;

export type PearlLoopIdentifiedProblem = {
  problem: PearlLoopProblem;
  identity: PearlLoopProblemIdentity;
};

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使う。
 * `threadCount` は、答えの輪で境目を越える糸の数。
 */
export type PearlLoopSolveWorkload = {
  threadCount: number;
  pearlCount: number;
};

function isSideWithin(value: unknown, maximum: number): value is number {
  return (
    isNonNegativeInteger(value) && value >= MINIMUM_SIDE && value <= maximum
  );
}

function isPlayableSize({
  columns,
  rows,
}: Record<"columns" | "rows", unknown>): boolean {
  return (
    isSideWithin(columns, MAXIMUM_COLUMNS) && isSideWithin(rows, MAXIMUM_ROWS)
  );
}

export function assertPearlLoopProblem({ board }: PearlLoopProblem): void {
  if (!isPlayableSize(board)) {
    throw new RangeError(
      `Pearl loop board must be ${MINIMUM_SIDE}×${MINIMUM_SIDE} to ${MAXIMUM_COLUMNS}×${MAXIMUM_ROWS}`,
    );
  }
  if (board.pearls.length !== board.columns * board.rows) {
    throw new RangeError("Pearl loop board pearls must fill the board");
  }
  if (board.pearls.every((pearl) => pearl === null)) {
    throw new RangeError("Pearl loop board must have a pearl to pass through");
  }
}

export function isCurrentPearlLoopProblemIdentity(
  value: unknown,
): value is PearlLoopProblemIdentity {
  return (
    isRecordObject(value) &&
    isRecordObject(value.conditions) &&
    value.generatorVersion === PEARL_LOOP_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isPlayableSize({
      columns: value.conditions.columns,
      rows: value.conditions.rows,
    })
  );
}

export function isPearlLoopRecordedProblemIdentity(
  value: unknown,
): value is PearlLoopRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
    isProblemIdentity: isCurrentPearlLoopProblemIdentity,
  });
}

function isCountWithinBoard(value: unknown, minimum: number): value is number {
  return (
    isNonNegativeInteger(value) &&
    value >= minimum &&
    value <= MAXIMUM_COLUMNS * MAXIMUM_ROWS
  );
}

export function isPearlLoopSolveWorkload(
  value: unknown,
): value is PearlLoopSolveWorkload {
  return (
    isRecordObject(value) &&
    isCountWithinBoard(value.threadCount, MINIMUM_THREAD_COUNT) &&
    isCountWithinBoard(value.pearlCount, 1)
  );
}
