import { isInNumericRange, type NumericRange } from "@/games/difficulty";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/problem-id";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  assertTentsBoard,
  listTentsAdjacentIndices,
  TENTS_MINIMUM_BOARD_SIZE,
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

export const TENTS_MAXIMUM_BOARD_SIZE = 10;

/** 問題集に入れる盤面の、いちばん小さい一辺。 */
const TENTS_MINIMUM_GENERATED_BOARD_SIZE = 6;

/**
 * 木を付ける所の選び方。
 * - `random`: テントの空いている隣から無作為。
 * - `shared`・`apart`: ほかのテントにも多く接する隣・あまり接しない隣を先に選ぶ。
 */
export const tentsTreePlacements = ["random", "shared", "apart"] as const;

export type TentsTreePlacement = (typeof tentsTreePlacements)[number];

export type TentsGenerationConditions = {
  size: number;
  treeCount: number;
  treePlacement: TentsTreePlacement;
};

/** 生成で調べる木の本数。マスの 15〜22% にする。 */
export function getTentsTreeCountRange(size: number): NumericRange {
  const cellCount = size * size;
  return {
    minimum: Math.round(cellCount * 0.15),
    maximum: Math.round(cellCount * 0.22),
  };
}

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

/**
 * 問題を解き切るのに要る作業の量。速さの基準時間を問題ごとに決めるのに使い、難易度の判定には使わない。
 * - `basicRoundCount`: 見て分かる所を、盤面全体で1回ずつ進めた回数。
 * - `stallCount`: 見て分かる所が無くなり、立ち止まって読む所の数。
 * - `pairingStallCount`: そのうち、どのテントがどの木のものかを読んで進む所の数。
 * - `combiningStallCount`: そのうち、数字と木の本数を合わせる読みか、それより深い読みで進む所の数。
 */
export type TentsSolveWorkload = {
  treeCount: number;
  basicRoundCount: number;
  stallCount: number;
  pairingStallCount: number;
  combiningStallCount: number;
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

function isGenerationConditions(
  value: unknown,
): value is TentsGenerationConditions {
  return (
    isRecordObject(value) &&
    isBoardSize(value.size) &&
    value.size >= TENTS_MINIMUM_GENERATED_BOARD_SIZE &&
    isNonNegativeInteger(value.treeCount) &&
    isInNumericRange(value.treeCount, getTentsTreeCountRange(value.size)) &&
    tentsTreePlacements.some((placement) => placement === value.treePlacement)
  );
}

export function isCurrentTentsProblemIdentity(
  value: unknown,
): value is TentsProblemIdentity {
  return (
    isRecordObject(value) &&
    value.generatorVersion === TENTS_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isGenerationConditions(value.conditions)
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
    value.treeCount <= TENTS_MAXIMUM_BOARD_SIZE * TENTS_MAXIMUM_BOARD_SIZE &&
    isNonNegativeInteger(value.basicRoundCount) &&
    isNonNegativeInteger(value.stallCount) &&
    isNonNegativeInteger(value.pairingStallCount) &&
    isNonNegativeInteger(value.combiningStallCount) &&
    value.pairingStallCount <= value.stallCount &&
    value.combiningStallCount <= value.stallCount
  );
}
