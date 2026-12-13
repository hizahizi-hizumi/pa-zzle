import {
  assertMagicSquareBoard,
  getMagicSquareLineCellIndices,
  isMagicSquareValue,
  listMagicSquareLines,
  type MagicSquareBoard,
  type MagicSquareCell,
} from "@/games/magic-square/puzzle/board";
import {
  isMagicSquareLineViolation,
  listMagicSquareLineEvaluations,
} from "@/games/magic-square/puzzle/rules";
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

export type MagicSquareProblem = {
  givens: MagicSquareBoard;
};

export const magicSquareBoardSizes = [4, 5, 6] as const;

export type MagicSquareBoardSize = (typeof magicSquareBoardSizes)[number];

export function isMagicSquareBoardSize(
  value: unknown,
): value is MagicSquareBoardSize {
  return magicSquareBoardSizes.some((size) => size === value);
}

function hasEmptyCell(givens: MagicSquareBoard): boolean {
  return givens.cells.includes(null);
}

function hasViolatedLine(givens: MagicSquareBoard): boolean {
  return listMagicSquareLineEvaluations(givens).some(({ status }) =>
    isMagicSquareLineViolation(status),
  );
}

/**
 * 盤面の形、置いてある数、空きがあること、最初から置いてある数だけで違反の列が無いことを確かめる。
 * 答えが1つで推理だけで解けることは、問題を作るときに確かめるので、ここでは確かめない。
 */
export function assertMagicSquareProblem(problem: MagicSquareProblem): void {
  const { givens } = problem;
  assertMagicSquareBoard(givens);

  if (!isMagicSquareBoardSize(givens.size)) {
    throw new RangeError(
      `Unsupported magic square board size: ${givens.size}×${givens.size}`,
    );
  }
  if (!hasEmptyCell(givens)) {
    throw new RangeError("Magic square problem must have an empty cell");
  }
  if (hasViolatedLine(givens)) {
    throw new RangeError("Magic square givens must not violate any line");
  }
}

/** 最初から置いてある数の符号化（`seed`）が変わり、同じ identity から別の問題ができるようになったら上げる。 */
export const MAGIC_SQUARE_GENERATOR_VERSION = "1";

export type MagicSquareProblemConditions = {
  size: MagicSquareBoardSize;
};

export type MagicSquareProblemIdentity = {
  generatorVersion: typeof MAGIC_SQUARE_GENERATOR_VERSION;
  seed: ProblemSeed;
  conditions: MagicSquareProblemConditions;
};

export type MagicSquareRecordedProblemIdentity = RecordedProblemIdentity;

export type MagicSquareIdentifiedProblem = {
  problem: MagicSquareProblem;
  identity: MagicSquareProblemIdentity;
};

export type MagicSquareReadingWorkload = {
  stuckPlaceCount: number;
  tier3PlaceCount: number;
  stuckSweepTotal: number;
};

export type MagicSquareSolveWorkload = MagicSquareReadingWorkload & {
  cellCount: number;
  emptyCellCount: number;
};

const emptyCellNotation = "0";
const cellSeparator = ".";
const cellNotationPattern = /^(0|[1-9][0-9]*)$/;

export function encodeMagicSquareSeed(
  cells: readonly MagicSquareCell[],
): string {
  return cells.map((cell) => cell ?? emptyCellNotation).join(cellSeparator);
}

/**
 * `seed` の記法だけから読める、盤面の一辺と最初から置いてある数の個数。問題を復号せずに数えるときに使い、
 * 数の範囲・重なりと、一辺が出す大きさかは確かめない。
 */
export function summarizeMagicSquareSeed(seed: string): {
  size: number;
  givenCount: number;
} {
  const notations = seed.split(cellSeparator);
  return {
    size: Math.sqrt(notations.length),
    givenCount: notations.filter((notation) => notation !== emptyCellNotation)
      .length,
  };
}

/** `seed` の記法だけから数える、マスが全部空いている列（縦・横・斜め）の本数。数の範囲・重なりは確かめない。 */
export function countMagicSquareSeedEmptyLines(seed: string): number {
  const notations = seed.split(cellSeparator);
  const size = Math.sqrt(notations.length);
  return listMagicSquareLines(size).filter((line) =>
    getMagicSquareLineCellIndices(size, line).every(
      (cellIndex) => notations[cellIndex] === emptyCellNotation,
    ),
  ).length;
}

function decodeMagicSquareProblem(
  seed: string,
  size: MagicSquareBoardSize,
): MagicSquareProblem | null {
  const notations = seed.split(cellSeparator);
  if (
    notations.length !== size * size ||
    !notations.every((notation) => cellNotationPattern.test(notation))
  ) {
    return null;
  }
  const cells = notations.map((notation): MagicSquareCell => {
    const value = Number(notation);
    return value === 0 ? null : value;
  });
  const values = cells.filter((cell) => cell !== null);
  const valid =
    values.every((value) => isMagicSquareValue(size, value)) &&
    new Set(values).size === values.length;
  return valid ? { givens: { size, cells } } : null;
}

export function restoreMagicSquareProblem(
  identity: MagicSquareProblemIdentity,
): MagicSquareIdentifiedProblem {
  if (identity.generatorVersion !== MAGIC_SQUARE_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported magic square generator version: ${identity.generatorVersion}`,
    );
  }
  const problem = decodeMagicSquareProblem(
    identity.seed,
    identity.conditions.size,
  );
  if (!problem) {
    throw new RangeError(`Invalid magic square problem seed: ${identity.seed}`);
  }
  assertMagicSquareProblem(problem);
  return { problem, identity };
}

/**
 * 記録・診断など外部から読み戻した値が、今の生成器で復元できる識別情報かを確かめる。
 * `restoreMagicSquareProblem` が受け付けるもの（今の版で、`seed` を復号でき、空きがあり、最初から置いてある数だけで違反の列が無い）だけを真にする。
 */
export function isCurrentMagicSquareProblemIdentity(
  value: unknown,
): value is MagicSquareProblemIdentity {
  if (
    !isRecordObject(value) ||
    !isRecordObject(value.conditions) ||
    value.generatorVersion !== MAGIC_SQUARE_GENERATOR_VERSION ||
    !isNonEmptyString(value.seed) ||
    !isMagicSquareBoardSize(value.conditions.size)
  ) {
    return false;
  }
  const problem = decodeMagicSquareProblem(value.seed, value.conditions.size);
  return (
    problem !== null &&
    hasEmptyCell(problem.givens) &&
    !hasViolatedLine(problem.givens)
  );
}

export function isMagicSquareRecordedProblemIdentity(
  value: unknown,
): value is MagicSquareRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: MAGIC_SQUARE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentMagicSquareProblemIdentity,
  });
}

export function createMagicSquareSolveWorkload(
  { givens: { cells } }: MagicSquareProblem,
  {
    stuckPlaceCount,
    tier3PlaceCount,
    stuckSweepTotal,
  }: MagicSquareReadingWorkload,
): MagicSquareSolveWorkload {
  return {
    cellCount: cells.length,
    emptyCellCount: cells.filter((cell) => cell === null).length,
    stuckPlaceCount,
    tier3PlaceCount,
    stuckSweepTotal,
  };
}

/** 段3の所は組を突き合わせた所のうちの数で、組を突き合わせた所はどれも1巡以上なので、その大小も確かめる。 */
export function isMagicSquareSolveWorkload(
  value: unknown,
): value is MagicSquareSolveWorkload {
  if (!isRecordObject(value)) {
    return false;
  }
  const {
    cellCount,
    emptyCellCount,
    stuckPlaceCount,
    tier3PlaceCount,
    stuckSweepTotal,
  } = value;
  return (
    isNonNegativeInteger(cellCount) &&
    isNonNegativeInteger(emptyCellCount) &&
    isNonNegativeInteger(stuckPlaceCount) &&
    isNonNegativeInteger(tier3PlaceCount) &&
    isNonNegativeInteger(stuckSweepTotal) &&
    emptyCellCount <= cellCount &&
    tier3PlaceCount <= stuckPlaceCount &&
    stuckPlaceCount <= stuckSweepTotal
  );
}

export const _private = {
  decodeMagicSquareProblem,
};
