import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import {
  assertLightUpProblem,
  createLightUpSolveWorkload,
  LIGHT_UP_GENERATOR_VERSION,
  type LightUpIdentifiedProblem,
  type LightUpProblem,
  type LightUpProblemIdentity,
  type LightUpSolveWorkload,
} from "@/games/light-up/problem/problem";
import problemPoolJson from "@/games/light-up/problem/problem-pool.json";
import { parseLightUpBoard } from "@/games/light-up/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

const rowSeparator = "/";

/**
 * 問題集の1問。
 * - `seed`: 問題の出どころ。identity の seed にする。
 * - `encodedBoard`: 盤面の記法（`parseLightUpBoard`）の行を `/` でつないだ文字列。
 */
export type LightUpProblemPoolEntry = readonly [
  seed: string,
  encodedBoard: string,
];

export type LightUpPooledProblem = LightUpIdentifiedProblem & {
  workload: LightUpSolveWorkload;
};

export type LightUpProblemPool = {
  generatorVersion: typeof LIGHT_UP_GENERATOR_VERSION;
  levels: Record<LightUpDifficulty, readonly LightUpProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as LightUpProblemPool;

export function decodeLightUpPoolProblem(encodedBoard: string): LightUpProblem {
  const problem = {
    board: parseLightUpBoard(encodedBoard.split(rowSeparator)),
  };
  assertLightUpProblem(problem);
  return problem;
}

/** 盤面を作り直さずに一辺を求める。行の数が一辺。 */
function getEncodedBoardSize(encodedBoard: string): number {
  return encodedBoard.split(rowSeparator).length;
}

export function toLightUpPoolIdentity([
  seed,
  encodedBoard,
]: LightUpProblemPoolEntry): LightUpProblemIdentity {
  return {
    generatorVersion: LIGHT_UP_GENERATOR_VERSION,
    seed,
    conditions: { size: getEncodedBoardSize(encodedBoard) },
  };
}

export function toLightUpPooledProblem(
  entry: LightUpProblemPoolEntry,
): LightUpPooledProblem {
  const problem = decodeLightUpPoolProblem(entry[1]);
  return {
    problem,
    identity: toLightUpPoolIdentity(entry),
    workload: createLightUpSolveWorkload(problem),
  };
}

export function listLightUpPoolEntries(
  difficulty: LightUpDifficulty,
): readonly LightUpProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toLightUpPoolIdentity,
);

/** 問題 ID を、問題集の並び順で返す。 */
export function listLightUpPoolProblemIds(
  difficulty: LightUpDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

/** 問題集に無い ID・別の難易度の ID には `null` を返す。 */
export function findLightUpPoolEntryByProblemId(
  difficulty: LightUpDifficulty,
  problemId: string,
): LightUpProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, LightUpProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, LightUpProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [entry[0], entry]),
  );
  return entriesBySeed;
}

export function findLightUpPoolEntry(
  identity: LightUpProblemIdentity,
): LightUpProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  if (!entry) {
    return null;
  }
  return toLightUpPoolIdentity(entry).conditions.size ===
    identity.conditions.size
    ? entry
    : null;
}

/** 始めたときの盤面を見れば分かる、問題の特徴。 */
export type LightUpProblemFeatures = {
  size: number;
  clueCount: number;
};

/**
 * 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法の文字を数える。
 */
export function findLightUpPoolProblemFeatures(
  difficulty: LightUpDifficulty,
  problemId: string,
): LightUpProblemFeatures | null {
  const entry = findLightUpPoolEntryByProblemId(difficulty, problemId);
  if (!entry) {
    return null;
  }
  const encodedBoard = entry[1];
  return {
    size: getEncodedBoardSize(encodedBoard),
    clueCount: Array.from(encodedBoard).filter((notation) =>
      /[0-4]/.test(notation),
    ).length,
  };
}

export const lightUpProblemFeatureAxes = [
  {
    id: "clue-count",
    getValue({ clueCount }) {
      return createCountFeatureValue(clueCount);
    },
  },
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<LightUpProblemFeatures>[];

export type LightUpProblemFeatureAxisId =
  (typeof lightUpProblemFeatureAxes)[number]["id"];
