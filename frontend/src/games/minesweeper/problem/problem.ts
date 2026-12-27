import {
  isNonEmptyString,
  isPositiveInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  assertMinesweeperBoard,
  assertMinesweeperCellIndex,
  getMinesweeperCellCount,
  type MinesweeperBoard,
} from "@/games/minesweeper/puzzle/board";
import {
  collectMinesweeperRevealCellIndices,
  getAdjacentMinesweeperMineCount,
  isMinesweeperMine,
} from "@/games/minesweeper/puzzle/rules";
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

export const MINESWEEPER_GENERATOR_VERSION = "1";

export type MinesweeperProblem = {
  board: MinesweeperBoard;
  initialRevealedCellIndices: readonly number[];
};

export type MinesweeperStartCellPlacement = "random" | "center";

export type MinesweeperGenerationConditions = {
  rows: number;
  columns: number;
  mineCount: number;
  startCellPlacement: MinesweeperStartCellPlacement;
};

export type MinesweeperProblemIdentity = {
  generatorVersion: typeof MINESWEEPER_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: MinesweeperGenerationConditions;
  generationAttempt: number;
};

export type MinesweeperIdentifiedProblem = {
  problem: MinesweeperProblem;
  identity: MinesweeperProblemIdentity;
};

const startCellPlacements: readonly MinesweeperStartCellPlacement[] = [
  "random",
  "center",
];

export function isCurrentMinesweeperProblemIdentity(
  value: unknown,
): value is MinesweeperProblemIdentity {
  if (!isRecordObject(value) || !isRecordObject(value.conditions)) {
    return false;
  }

  return (
    value.generatorVersion === MINESWEEPER_GENERATOR_VERSION &&
    isNonEmptyString(value.seed) &&
    isPositiveInteger(value.conditions.rows) &&
    isPositiveInteger(value.conditions.columns) &&
    isPositiveInteger(value.conditions.mineCount) &&
    startCellPlacements.includes(
      value.conditions.startCellPlacement as MinesweeperStartCellPlacement,
    ) &&
    isPositiveInteger(value.generationAttempt)
  );
}

export type MinesweeperRecordedProblemIdentity = RecordedProblemIdentity<{
  mineCount: number;
}>;

export function isMinesweeperRecordedProblemIdentity(
  value: unknown,
): value is MinesweeperRecordedProblemIdentity {
  return (
    isRecordedProblemIdentity(value, {
      generatorVersion: MINESWEEPER_GENERATOR_VERSION,
      isProblemIdentity: isCurrentMinesweeperProblemIdentity,
    }) && isPositiveInteger(value.conditions.mineCount)
  );
}

export function assertMinesweeperProblem(problem: MinesweeperProblem): void {
  assertMinesweeperBoard(problem.board);

  const initialRevealedCells = new Set<number>();
  for (const cellIndex of problem.initialRevealedCellIndices) {
    assertMinesweeperCellIndex(problem.board, cellIndex);
    if (initialRevealedCells.has(cellIndex)) {
      throw new Error("Minesweeper initial revealed cells must be unique");
    }
    if (isMinesweeperMine(problem.board, cellIndex)) {
      throw new Error("Minesweeper initial revealed cells must be safe");
    }
    initialRevealedCells.add(cellIndex);
  }
}

export function countMinesweeperMinimumOpenCount(
  problem: MinesweeperProblem,
): number {
  const { board } = problem;
  const revealed = new Set(problem.initialRevealedCellIndices);
  const safeCellIndices = Array.from(
    { length: getMinesweeperCellCount(board) },
    (_, cellIndex) => cellIndex,
  ).filter((cellIndex) => !isMinesweeperMine(board, cellIndex));
  let openCount = 0;

  for (const cellIndex of safeCellIndices) {
    if (
      revealed.has(cellIndex) ||
      getAdjacentMinesweeperMineCount(board, cellIndex) !== 0
    ) {
      continue;
    }
    openCount += 1;
    for (const openedCellIndex of collectMinesweeperRevealCellIndices(board, [
      cellIndex,
    ])) {
      revealed.add(openedCellIndex);
    }
  }

  for (const cellIndex of safeCellIndices) {
    if (!revealed.has(cellIndex)) {
      openCount += 1;
    }
  }

  return openCount;
}
