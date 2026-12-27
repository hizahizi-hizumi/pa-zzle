import {
  isNonEmptyString,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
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
import type { ProblemSeed } from "@/games/problem-seed";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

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

// 一意解で推理だけで解けることは出題時に検証するため、復元時は探索しない。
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

// 検証済みseedを前提とし、復号も妥当性検査も行わない。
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

// 検証済みseedを前提とし、妥当性検査は行わない。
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

// restoreMagicSquareProblemと同じ識別情報だけを受け付ける。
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

// 段3の所は組を突き合わせた所の一部で、各所は1巡以上を要する。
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
