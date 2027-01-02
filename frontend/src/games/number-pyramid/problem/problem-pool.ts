import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import {
  assertNumberPyramidProblem,
  isNumberPyramidBaseSize,
  NUMBER_PYRAMID_GENERATOR_VERSION,
  type NumberPyramidBaseSize,
  type NumberPyramidIdentifiedProblem,
  type NumberPyramidProblem,
  type NumberPyramidProblemIdentity,
  type NumberPyramidSolveWorkload,
} from "@/games/number-pyramid/problem/problem";
import problemPoolJson from "@/games/number-pyramid/problem/problem-pool.json";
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

/**
 * 問題集の1問。作業の量は、生成時の分析結果（`NumberPyramidSolveWorkload`）。
 * `encodedProblem` は、下の段の答えの数字と、最初から見せるマスの番号を `:` でつないだもの（例: `6513:0,7,9`）。
 */
export type NumberPyramidProblemPoolEntry = readonly [
  encodedProblem: string,
  readingCount: number,
  triedCount: number,
  sumCount: number,
  keyPressCount: number,
];

export type NumberPyramidPooledProblem = NumberPyramidIdentifiedProblem & {
  workload: NumberPyramidSolveWorkload;
};

export type NumberPyramidProblemPool = {
  generatorVersion: typeof NUMBER_PYRAMID_GENERATOR_VERSION;
  difficultyModelVersion: string;
  levels: Record<
    NumberPyramidDifficulty,
    readonly NumberPyramidProblemPoolEntry[]
  >;
};

const problemPool = problemPoolJson as unknown as NumberPyramidProblemPool;
const { levels } = problemPool;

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
  const [encodedProblem, readingCount, triedCount, sumCount, keyPressCount] =
    entry;
  const decoded = decodeNumberPyramidProblem(encodedProblem);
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
    workload: {
      readingCount,
      triedCount,
      sumCount,
      keyPressCount,
    },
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
  largestClue: number;
};

/** 図鑑は1つの難易度の全問で切り口の値を求めるので、問題の検査をせずに、書き出した形から直接求める。 */
export function findNumberPyramidPoolProblemFeatures(
  difficulty: NumberPyramidDifficulty,
  problemId: string,
): NumberPyramidProblemFeatures | null {
  const entry = findNumberPyramidPoolEntryByProblemId(difficulty, problemId);
  if (entry === null) {
    return null;
  }
  const decoded = decodeNumberPyramidProblem(entry[0]);
  const { cells } = solveFromBase(decoded);
  return {
    baseSize: decoded.baseSize,
    clueCount: decoded.clueCellIndices.length,
    largestClue: Math.max(
      ...decoded.clueCellIndices.map((cellIndex) => cells[cellIndex] ?? 0),
    ),
  };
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
  {
    id: "largest-clue",
    getValue({ largestClue }) {
      return createCountFeatureValue(largestClue);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<NumberPyramidProblemFeatures>[];

export type NumberPyramidProblemFeatureAxisId =
  (typeof numberPyramidProblemFeatureAxes)[number]["id"];

export const _private = { problemPool };
