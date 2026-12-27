import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import {
  assertPearlLoopProblem,
  PEARL_LOOP_GENERATOR_VERSION,
  type PearlLoopIdentifiedProblem,
  type PearlLoopPlayWorkload,
  type PearlLoopProblem,
  type PearlLoopProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import problemPoolJson from "@/games/pearl-loop/problem/problem-pool.json";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。
 * - `candidateNumber`: identity の seed にする番号。
 * - `encodedPearls`: 盤面の記法（`parsePearlLoopBoard`）の段を、区切らずにつないだ文字列。
 * - `threadCount`: 答えの輪の糸の数。
 * - `roundCount`・`stallCount`・`lookaheadCount`: `PearlLoopPlayWorkload` の同じ名前の値。
 */
export type PearlLoopProblemPoolEntry = readonly [
  candidateNumber: number,
  columns: number,
  encodedPearls: string,
  threadCount: number,
  roundCount: number,
  stallCount: number,
  lookaheadCount: number,
];

export type PearlLoopPooledProblem = PearlLoopIdentifiedProblem & {
  workload: PearlLoopPlayWorkload;
};

export type PearlLoopProblemPool = {
  generatorVersion: typeof PEARL_LOOP_GENERATOR_VERSION;
  levels: Record<PearlLoopDifficulty, readonly PearlLoopProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as PearlLoopProblemPool;

function countRows([, columns, encodedPearls]: PearlLoopProblemPoolEntry) {
  return Math.ceil(encodedPearls.length / columns);
}

function decodeProblem(entry: PearlLoopProblemPoolEntry): PearlLoopProblem {
  const [, columns, encodedPearls] = entry;
  const problem = {
    board: parsePearlLoopBoard(
      Array.from({ length: countRows(entry) }, (_, row) =>
        encodedPearls.slice(row * columns, (row + 1) * columns),
      ),
    ),
  };
  assertPearlLoopProblem(problem);
  return problem;
}

export function toPearlLoopPoolIdentity(
  entry: PearlLoopProblemPoolEntry,
): PearlLoopProblemIdentity {
  const [candidateNumber, columns] = entry;
  return {
    generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: { columns, rows: countRows(entry) },
  };
}

export function toPearlLoopPooledProblem(
  entry: PearlLoopProblemPoolEntry,
): PearlLoopPooledProblem {
  const problem = decodeProblem(entry);
  const [, , , threadCount, roundCount, stallCount, lookaheadCount] = entry;
  return {
    problem,
    identity: toPearlLoopPoolIdentity(entry),
    workload: {
      threadCount,
      pearlCount: problem.board.pearls.filter((pearl) => pearl !== null).length,
      roundCount,
      stallCount,
      lookaheadCount,
    },
  };
}

export function listPearlLoopPoolEntries(
  difficulty: PearlLoopDifficulty,
): readonly PearlLoopProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toPearlLoopPoolIdentity,
);

export function listPearlLoopPoolProblemIds(
  difficulty: PearlLoopDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findPearlLoopPoolEntryByProblemId(
  difficulty: PearlLoopDifficulty,
  problemId: string,
): PearlLoopProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, PearlLoopProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, PearlLoopProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [String(entry[0]), entry]),
  );
  return entriesBySeed;
}

export function findPearlLoopPoolEntry({
  generatorVersion,
  seed,
  conditions,
}: PearlLoopProblemIdentity): PearlLoopProblemPoolEntry | null {
  if (generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(seed);
  if (!entry) {
    return null;
  }
  const { columns, rows } = toPearlLoopPoolIdentity(entry).conditions;
  return conditions.columns === columns && conditions.rows === rows
    ? entry
    : null;
}

export type PearlLoopProblemFeatures = {
  columns: number;
  rows: number;
  blackPearlCount: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法の文字を数える。 */
export function getPearlLoopPoolEntryFeatures(
  entry: PearlLoopProblemPoolEntry,
): PearlLoopProblemFeatures {
  const [, columns, encodedPearls] = entry;
  return {
    columns,
    rows: countRows(entry),
    blackPearlCount: Array.from(encodedPearls).filter(
      (notation) => notation === "B",
    ).length,
  };
}

export function findPearlLoopPoolProblemFeatures(
  difficulty: PearlLoopDifficulty,
  problemId: string,
): PearlLoopProblemFeatures | null {
  const entry = findPearlLoopPoolEntryByProblemId(difficulty, problemId);
  return entry && getPearlLoopPoolEntryFeatures(entry);
}

export const pearlLoopProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ columns, rows }) {
      return createBoardSizeFeatureValue(rows, columns);
    },
  },
  {
    id: "black-pearl-count",
    getValue({ blackPearlCount }) {
      return createCountFeatureValue(blackPearlCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<PearlLoopProblemFeatures>[];

export type PearlLoopProblemFeatureAxisId =
  (typeof pearlLoopProblemFeatureAxes)[number]["id"];
