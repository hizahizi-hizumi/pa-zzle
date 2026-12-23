import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import {
  assertTentsProblem,
  createTentsSolveWorkload,
  TENTS_GENERATOR_VERSION,
  type TentsIdentifiedProblem,
  type TentsProblemIdentity,
  type TentsSolveWorkload,
} from "@/games/tents/problem/problem";
import problemPoolJson from "@/games/tents/problem/problem-pool.json";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";

const rowSeparator = "/";

/** `encodedLayout` は、答えのテントまで書いた盤面の記法（`parseTentsSolvedLayout`）の行を `/` でつないだ文字列。 */
export type TentsProblemPoolEntry = readonly [
  seed: string,
  encodedLayout: string,
];

export type TentsPooledProblem = TentsIdentifiedProblem & {
  workload: TentsSolveWorkload;
};

export type TentsProblemPool = {
  generatorVersion: typeof TENTS_GENERATOR_VERSION;
  levels: Record<TentsDifficulty, readonly TentsProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as TentsProblemPool;

function getEncodedBoardSize(encodedLayout: string): number {
  return encodedLayout.split(rowSeparator).length;
}

export function toTentsPoolIdentity([
  seed,
  encodedLayout,
]: TentsProblemPoolEntry): TentsProblemIdentity {
  return {
    generatorVersion: TENTS_GENERATOR_VERSION,
    seed,
    conditions: { size: getEncodedBoardSize(encodedLayout) },
  };
}

export function toTentsPooledProblem(
  entry: TentsProblemPoolEntry,
): TentsPooledProblem {
  const { board } = parseTentsSolvedLayout(entry[1].split(rowSeparator));
  const problem = { board };
  assertTentsProblem(problem);
  return {
    problem,
    identity: toTentsPoolIdentity(entry),
    workload: createTentsSolveWorkload(problem),
  };
}

export function listTentsPoolEntries(
  difficulty: TentsDifficulty,
): readonly TentsProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toTentsPoolIdentity,
);

export function listTentsPoolProblemIds(
  difficulty: TentsDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findTentsPoolEntryByProblemId(
  difficulty: TentsDifficulty,
  problemId: string,
): TentsProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, TentsProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, TentsProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [entry[0], entry]),
  );
  return entriesBySeed;
}

export function findTentsPoolEntry(
  identity: TentsProblemIdentity,
): TentsProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  return entry && getEncodedBoardSize(entry[1]) === identity.conditions.size
    ? entry
    : null;
}

export type TentsProblemFeatures = {
  size: number;
  treeCount: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法の文字を数える。 */
export function findTentsPoolProblemFeatures(
  difficulty: TentsDifficulty,
  problemId: string,
): TentsProblemFeatures | null {
  const entry = findTentsPoolEntryByProblemId(difficulty, problemId);
  if (!entry) {
    return null;
  }
  const encodedLayout = entry[1];
  return {
    size: getEncodedBoardSize(encodedLayout),
    treeCount: Array.from(encodedLayout).filter((notation) => notation === "T")
      .length,
  };
}

export const tentsProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
  {
    id: "tree-count",
    getValue({ treeCount }) {
      return createCountFeatureValue(treeCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<TentsProblemFeatures>[];

export type TentsProblemFeatureAxisId =
  (typeof tentsProblemFeatureAxes)[number]["id"];
