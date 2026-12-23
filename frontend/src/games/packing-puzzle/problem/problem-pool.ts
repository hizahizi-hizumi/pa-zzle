import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import {
  createPackingPuzzleProblem,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleIdentifiedProblem,
  type PackingPuzzleProblemIdentity,
  parsePackingPuzzleGrid,
} from "@/games/packing-puzzle/problem/problem";
import {
  measurePackingPuzzleWorkload,
  type PackingPuzzleWorkload,
} from "@/games/packing-puzzle/problem/workload";
import { getPackingPuzzleShapeLength } from "@/games/packing-puzzle/puzzle/shape";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import {
  createProblemId,
  createProblemPoolIndex,
  type ProblemId,
} from "@/games/problem-id";

/**
 * - `grid`: 答えの格子（`parsePackingPuzzleGrid` の記法）。
 * - `initialRotations`: identity の `initialRotations` を1文字ずつの数字でつないだもの。
 */
export type PackingPuzzleProblemPoolEntry = readonly [
  grid: string,
  initialRotations: string,
];

export type PackingPuzzlePooledProblem = PackingPuzzleIdentifiedProblem & {
  workload: PackingPuzzleWorkload;
};

const problemPool = {
  "1": [["###BB/AAA#B/A##CB/AACCB/DDCEE/DDDEE", "13120"]],
  "2": [["DDDDD/DCCEE/BC#EE/BCAEE/BCA##/BAAAA", "31021"]],
  "3": [["###CCC/BBCCCD/#BBDDD/#EEEDD/FFE#AA/FF#AAA", "311210"]],
  "4": [["A####GG/A##FFGG/AA#FFEE/AA#FEEE/#BBFCED/#BCCCDD/#BBBCCD", "2130210"]],
  "5": [
    [
      "A##CCC##/AAAAC#E#/BBBBCEE#/##BIIIE#/D#BIIHEE/DDDFGHHH/##DFGGGH/#FFFFGGH",
      "132103212",
    ],
  ],
} as const satisfies Record<
  PackingPuzzleDifficulty,
  readonly PackingPuzzleProblemPoolEntry[]
>;

export function toPackingPuzzlePoolIdentity([
  grid,
  initialRotations,
]: PackingPuzzleProblemPoolEntry): PackingPuzzleProblemIdentity {
  return {
    generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
    seed: grid,
    conditions: { initialRotations: Array.from(initialRotations, Number) },
  };
}

export function toPackingPuzzlePooledProblem(
  entry: PackingPuzzleProblemPoolEntry,
): PackingPuzzlePooledProblem {
  const identity = toPackingPuzzlePoolIdentity(entry);
  return {
    problem: createPackingPuzzleProblem(identity),
    identity,
    workload: measurePackingPuzzleWorkload(identity),
  };
}

export function listPackingPuzzlePoolEntries(
  difficulty: PackingPuzzleDifficulty,
): readonly PackingPuzzleProblemPoolEntry[] {
  return problemPool[difficulty];
}

const poolIndex = createProblemPoolIndex<
  PackingPuzzleDifficulty,
  PackingPuzzleProblemPoolEntry
>(problemPool, toPackingPuzzlePoolIdentity);

export function listPackingPuzzlePoolProblemIds(
  difficulty: PackingPuzzleDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findPackingPuzzlePoolEntryByProblemId(
  difficulty: PackingPuzzleDifficulty,
  problemId: string,
): PackingPuzzleProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export function findPackingPuzzlePoolEntry(
  identity: PackingPuzzleProblemIdentity,
): PackingPuzzleProblemPoolEntry | null {
  const problemId = createProblemId(identity);
  for (const difficulty of Object.keys(
    problemPool,
  ) as PackingPuzzleDifficulty[]) {
    const entry = findPackingPuzzlePoolEntryByProblemId(difficulty, problemId);
    if (entry !== null) {
      return entry;
    }
  }
  return null;
}

export type PackingPuzzleProblemFeatures = {
  rowCount: number;
  columnCount: number;
  longestPieceLength: number;
};

export function readPackingPuzzleGridFeatures(
  grid: string,
): PackingPuzzleProblemFeatures {
  const { frame, pieces } = parsePackingPuzzleGrid(grid);
  return {
    rowCount: frame.rowCount,
    columnCount: frame.columnCount,
    longestPieceLength: Math.max(
      ...pieces.map(({ shape }) => getPackingPuzzleShapeLength(shape)),
    ),
  };
}

export function findPackingPuzzlePoolProblemFeatures(
  difficulty: PackingPuzzleDifficulty,
  problemId: string,
): PackingPuzzleProblemFeatures | null {
  const entry = findPackingPuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? readPackingPuzzleGridFeatures(entry[0]) : null;
}

export const packingPuzzleProblemFeatureAxes = [
  {
    id: "frame-size",
    getValue({ rowCount, columnCount }) {
      return createBoardSizeFeatureValue(rowCount, columnCount);
    },
  },
  {
    id: "longest-piece",
    getValue({ longestPieceLength }) {
      return createCountFeatureValue(longestPieceLength);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<PackingPuzzleProblemFeatures>[];

export type PackingPuzzleProblemFeatureAxisId =
  (typeof packingPuzzleProblemFeatureAxes)[number]["id"];
