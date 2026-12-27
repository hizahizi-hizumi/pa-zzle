import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import {
  createPackingPuzzleProblem,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleIdentifiedProblem,
  type PackingPuzzleProblemIdentity,
  parsePackingPuzzleGrid,
} from "@/games/packing-puzzle/problem/problem";
import problemPoolJson from "@/games/packing-puzzle/problem/problem-pool.json";
import {
  measurePackingPuzzleHandlingWorkload,
  type PackingPuzzleWorkload,
} from "@/games/packing-puzzle/problem/workload";
import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import { getPackingPuzzleShapeLength } from "@/games/packing-puzzle/puzzle/shape";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。
 * - `grid`: 答えの格子（`parsePackingPuzzleGrid` の記法）。
 * - `initialRotations`: identity の `initialRotations` を1文字ずつの数字でつないだもの。
 * - `lookaheadStepCount` / `imaginedPlacementCount`: 生成時に測った読みの量（`PackingPuzzleReadingWorkload`）。
 */
export type PackingPuzzleProblemPoolEntry = readonly [
  grid: string,
  initialRotations: string,
  lookaheadStepCount: number,
  imaginedPlacementCount: number,
];

export type PackingPuzzlePooledProblem = PackingPuzzleIdentifiedProblem & {
  workload: PackingPuzzleWorkload;
};

export type PackingPuzzleProblemPool = {
  generatorVersion: typeof PACKING_PUZZLE_GENERATOR_VERSION;
  levels: Record<
    PackingPuzzleDifficulty,
    readonly PackingPuzzleProblemPoolEntry[]
  >;
};

const problemPool = problemPoolJson as unknown as PackingPuzzleProblemPool;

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
  const [, , lookaheadStepCount, imaginedPlacementCount] = entry;
  return {
    problem: createPackingPuzzleProblem(identity),
    identity,
    workload: {
      ...measurePackingPuzzleHandlingWorkload(identity),
      lookaheadStepCount,
      imaginedPlacementCount,
    },
  };
}

export function listPackingPuzzlePoolEntries(
  difficulty: PackingPuzzleDifficulty,
): readonly PackingPuzzleProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex<
  PackingPuzzleDifficulty,
  PackingPuzzleProblemPoolEntry
>(problemPool.levels, toPackingPuzzlePoolIdentity);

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
  for (const { id: difficulty } of difficultyLevels) {
    const entry = findPackingPuzzlePoolEntryByProblemId(difficulty, problemId);
    if (entry !== null) {
      return entry;
    }
  }
  return null;
}

/** `innerClosedGroupCount` は、枠の縁に並ばない、つながった置けないマスのまとまりの数。 */
export type PackingPuzzleProblemFeatures = {
  rowCount: number;
  columnCount: number;
  innerClosedGroupCount: number;
  pieceCount: number;
  longestPieceLength: number;
};

function countInnerClosedGroups({
  rowCount,
  columnCount,
  openCells,
}: PackingPuzzleFrame): number {
  const seen = new Set<number>();

  /** つながった置けないマスをたどり、枠の縁に届くマスがあったかを返す。 */
  function reachesEdge(row: number, column: number): boolean {
    if (row < 0 || row >= rowCount || column < 0 || column >= columnCount) {
      return true;
    }
    const cell = row * columnCount + column;
    if (openCells[cell] || seen.has(cell)) {
      return false;
    }
    seen.add(cell);
    return [
      reachesEdge(row - 1, column),
      reachesEdge(row + 1, column),
      reachesEdge(row, column - 1),
      reachesEdge(row, column + 1),
    ].includes(true);
  }

  return openCells.filter(
    (open, cell) =>
      !open &&
      !seen.has(cell) &&
      !reachesEdge(Math.floor(cell / columnCount), cell % columnCount),
  ).length;
}

export function readPackingPuzzleGridFeatures(
  grid: string,
): PackingPuzzleProblemFeatures {
  const { frame, pieces } = parsePackingPuzzleGrid(grid);
  return {
    rowCount: frame.rowCount,
    columnCount: frame.columnCount,
    innerClosedGroupCount: countInnerClosedGroups(frame),
    pieceCount: pieces.length,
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
    id: "inner-closed-group",
    getValue({ innerClosedGroupCount }) {
      return createCountFeatureValue(innerClosedGroupCount);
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
