import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import {
  assertNumberPyramidProblem,
  countNumberPyramidEmptyCells,
  isNumberPyramidBaseSize,
  NUMBER_PYRAMID_GENERATOR_VERSION,
  type NumberPyramidBaseSize,
  type NumberPyramidIdentifiedProblem,
  type NumberPyramidProblem,
  type NumberPyramidProblemIdentity,
} from "@/games/number-pyramid/problem/problem";
import {
  countNumberPyramidCells,
  isNumberPyramidCellIndex,
  type NumberPyramidBoard,
  type NumberPyramidCell,
} from "@/games/number-pyramid/puzzle/board";
import { fillNumberPyramidSums } from "@/games/number-pyramid/puzzle/rules";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/** `encodedProblem` は、下の段の答えの数字と、最初から見せるマスの番号を `:` でつないだもの（例: `6513:0,7,9`）。 */
export type NumberPyramidProblemPoolEntry = readonly [encodedProblem: string];

export type NumberPyramidPooledProblem = NumberPyramidIdentifiedProblem & {
  emptyCellCount: number;
};

const levels: Record<
  NumberPyramidDifficulty,
  readonly NumberPyramidProblemPoolEntry[]
> = {
  "1": [["6513:0,7,9"]],
  "2": [["16798:2,4,5,13"]],
  "3": [["85176:0,7,8,11,14"]],
  "4": [["795832:5,14,15,20"]],
  "5": [["463258:10,13,18,19,20"]],
};

type DecodedNumberPyramidProblem = {
  baseSize: NumberPyramidBaseSize;
  baseValues: readonly number[];
  clueCellIndices: readonly number[];
};

function decodeNumberPyramidProblem(
  encodedProblem: string,
): DecodedNumberPyramidProblem {
  const [, base = "", clues = ""] =
    /^([1-9]+):(\d+(?:,\d+)*)$/.exec(encodedProblem) ?? [];
  const baseSize = base.length;
  const clueCellIndices = clues.split(",").map(Number);
  if (
    !isNumberPyramidBaseSize(baseSize) ||
    !clueCellIndices.every((cellIndex) =>
      isNumberPyramidCellIndex(baseSize, cellIndex),
    )
  ) {
    throw new RangeError(`Unknown number pyramid problem: ${encodedProblem}`);
  }
  return { baseSize, baseValues: [...base].map(Number), clueCellIndices };
}

function solveFromBase({
  baseSize,
  baseValues,
}: DecodedNumberPyramidProblem): NumberPyramidBoard {
  return fillNumberPyramidSums({
    baseSize,
    cells: Array.from(
      { length: countNumberPyramidCells(baseSize) },
      (_, cellIndex): NumberPyramidCell => baseValues[cellIndex] ?? null,
    ),
  });
}

export function toNumberPyramidPoolIdentity([
  encodedProblem,
]: NumberPyramidProblemPoolEntry): NumberPyramidProblemIdentity {
  const { baseSize, clueCellIndices } =
    decodeNumberPyramidProblem(encodedProblem);
  return {
    generatorVersion: NUMBER_PYRAMID_GENERATOR_VERSION,
    seed: encodedProblem,
    conditions: { baseSize, clueCount: clueCellIndices.length },
  };
}

export function toNumberPyramidPooledProblem(
  entry: NumberPyramidProblemPoolEntry,
): NumberPyramidPooledProblem {
  const decoded = decodeNumberPyramidProblem(entry[0]);
  const { baseSize, cells } = solveFromBase(decoded);
  const problem: NumberPyramidProblem = {
    clues: {
      baseSize,
      cells: cells.map((value, cellIndex) =>
        decoded.clueCellIndices.includes(cellIndex) ? value : null,
      ),
    },
  };
  assertNumberPyramidProblem(problem);
  return {
    problem,
    identity: toNumberPyramidPoolIdentity(entry),
    emptyCellCount: countNumberPyramidEmptyCells(problem),
  };
}

export function listNumberPyramidPoolEntries(
  difficulty: NumberPyramidDifficulty,
): readonly NumberPyramidProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toNumberPyramidPoolIdentity);

export function listNumberPyramidPoolProblemIds(
  difficulty: NumberPyramidDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findNumberPyramidPoolEntryByProblemId(
  difficulty: NumberPyramidDifficulty,
  problemId: string,
): NumberPyramidProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type NumberPyramidProblemFeatures = {
  baseSize: number;
  clueCount: number;
};

export function findNumberPyramidPoolProblemFeatures(
  difficulty: NumberPyramidDifficulty,
  problemId: string,
): NumberPyramidProblemFeatures | null {
  const entry = findNumberPyramidPoolEntryByProblemId(difficulty, problemId);
  return entry === null ? null : toNumberPyramidPoolIdentity(entry).conditions;
}

export const numberPyramidProblemFeatureAxes = [
  {
    id: "base-size",
    getValue({ baseSize }) {
      return createCountFeatureValue(baseSize);
    },
  },
  {
    id: "clue-count",
    getValue({ clueCount }) {
      return createCountFeatureValue(clueCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<NumberPyramidProblemFeatures>[];

export type NumberPyramidProblemFeatureAxisId =
  (typeof numberPyramidProblemFeatureAxes)[number]["id"];
