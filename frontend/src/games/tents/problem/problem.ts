import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  assertTentsBoard,
  listTentsAdjacentIndices,
  type TentsBoard,
} from "@/games/tents/puzzle/board";
import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** どの問題も答えは1つなので、答えは持たず、決まりを全部満たしたかでクリアを決める。 */
export type TentsProblem = {
  board: TentsBoard;
};

/** 問題集の作り方を変えて、同じ identity から別の問題ができるようになったら上げる。 */
export const TENTS_GENERATOR_VERSION = "1";

export const TENTS_MINIMUM_BOARD_SIZE = 2;
export const TENTS_MAXIMUM_BOARD_SIZE = 10;

export type TentsGenerationConditions = {
  size: number;
};

export type TentsProblemIdentity = {
  generatorVersion: typeof TENTS_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: TentsGenerationConditions;
};

export type TentsRecordedProblemIdentity = RecordedProblemIdentity;

export type TentsIdentifiedProblem = {
  problem: TentsProblem;
  identity: TentsProblemIdentity;
};

/** 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。 */
export type TentsSolveWorkload = {
  treeCount: number;
};

function isBoardSize(value: unknown): value is number {
  return (
    isNonNegativeInteger(value) &&
    value >= TENTS_MINIMUM_BOARD_SIZE &&
    value <= TENTS_MAXIMUM_BOARD_SIZE
  );
}

function countTrees({ squares }: TentsBoard): number {
  return squares.filter((square) => square === "tree").length;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function assertTentsProblem({ board }: TentsProblem): void {
  assertTentsBoard(board);

  if (!isBoardSize(board.size)) {
    throw new RangeError(
      `Tents board must be at most ${TENTS_MAXIMUM_BOARD_SIZE}×${TENTS_MAXIMUM_BOARD_SIZE}`,
    );
  }

  const treeCount = countTrees(board);
  if (treeCount === 0) {
    throw new RangeError("Tents board must have a tree");
  }
  if (
    sum(board.rowTentCounts) !== treeCount ||
    sum(board.columnTentCounts) !== treeCount
  ) {
    throw new RangeError("Tents board must have as many tents as trees");
  }

  const enclosedTree = board.squares.some(
    (square, cellIndex) =>
      square === "tree" &&
      listTentsAdjacentIndices(board.size, cellIndex).every(
        (adjacentIndex) => board.squares[adjacentIndex] === "tree",
      ),
  );
  if (enclosedTree) {
    throw new RangeError("Tents tree must have a ground next to it");
  }
}

export function createTentsSolveWorkload({
  board,
}: TentsProblem): TentsSolveWorkload {
  return { treeCount: countTrees(board) };
}

export function isCurrentTentsProblemIdentity(
  value: unknown,
): value is TentsProblemIdentity {
  return (
    isRecordObject(value) &&
    isRecordObject(value.conditions) &&
    value.generatorVersion === TENTS_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isBoardSize(value.conditions.size)
  );
}

export function isTentsRecordedProblemIdentity(
  value: unknown,
): value is TentsRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: TENTS_GENERATOR_VERSION,
    isProblemIdentity: isCurrentTentsProblemIdentity,
  });
}

export function isTentsSolveWorkload(
  value: unknown,
): value is TentsSolveWorkload {
  return (
    isRecordObject(value) &&
    isNonNegativeInteger(value.treeCount) &&
    value.treeCount > 0 &&
    value.treeCount <= TENTS_MAXIMUM_BOARD_SIZE * TENTS_MAXIMUM_BOARD_SIZE
  );
}
