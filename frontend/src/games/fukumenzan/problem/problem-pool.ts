import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { FukumenzanDifficulty } from "@/games/fukumenzan/difficulty";
import {
  assertFukumenzanProblem,
  createFukumenzanProblemIdentity,
  type FUKUMENZAN_GENERATOR_VERSION,
  type FukumenzanIdentifiedProblem,
  type FukumenzanProblem,
  type FukumenzanProblemIdentity,
  parseFukumenzanEquation,
} from "@/games/fukumenzan/problem/problem";
import problemPoolJson from "@/games/fukumenzan/problem/problem-pool.json";
import {
  type FukumenzanWorkload,
  measureFukumenzanWorkload,
} from "@/games/fukumenzan/problem/workload";
import { getFukumenzanEquationStructure } from "@/games/fukumenzan/puzzle/equation";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

// identity.seedと同じ符号化を使う。
export type FukumenzanProblemPoolEntry = string;

export type FukumenzanPooledProblem = FukumenzanIdentifiedProblem & {
  workload: FukumenzanWorkload;
};

export type FukumenzanProblemPool = {
  generatorVersion: typeof FUKUMENZAN_GENERATOR_VERSION;
  splitCounts: Record<FukumenzanDifficulty, number>;
  levels: Record<FukumenzanDifficulty, readonly FukumenzanProblemPoolEntry[]>;
};

/** 生成時に一意解とレベルを確かめた問題集（`problem-pools/fukumenzan/generate.ts`）。 */
const problemPool = problemPoolJson as FukumenzanProblemPool;

export function decodeFukumenzanPoolProblem(
  entry: FukumenzanProblemPoolEntry,
): FukumenzanProblem {
  const problem = parseFukumenzanEquation(entry);
  if (problem === null) {
    throw new RangeError(`Invalid Fukumenzan pool entry: ${entry}`);
  }
  assertFukumenzanProblem(problem);
  return problem;
}

function toFukumenzanPoolIdentity(
  entry: FukumenzanProblemPoolEntry,
): FukumenzanProblemIdentity {
  return createFukumenzanProblemIdentity(decodeFukumenzanPoolProblem(entry));
}

export function getFukumenzanPoolSplitCount(
  difficulty: FukumenzanDifficulty,
): number {
  return problemPool.splitCounts[difficulty];
}

export function toFukumenzanPooledProblem(
  difficulty: FukumenzanDifficulty,
  entry: FukumenzanProblemPoolEntry,
): FukumenzanPooledProblem {
  const problem = decodeFukumenzanPoolProblem(entry);
  return {
    problem,
    identity: createFukumenzanProblemIdentity(problem),
    workload: measureFukumenzanWorkload(
      problem,
      getFukumenzanPoolSplitCount(difficulty),
    ),
  };
}

export function listFukumenzanPoolEntries(
  difficulty: FukumenzanDifficulty,
): readonly FukumenzanProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toFukumenzanPoolIdentity,
);

export function findFukumenzanPoolEntryByProblemId(
  difficulty: FukumenzanDifficulty,
  problemId: string,
): FukumenzanProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export function findFukumenzanPoolEntry(identity: FukumenzanProblemIdentity): {
  difficulty: FukumenzanDifficulty;
  entry: FukumenzanProblemPoolEntry;
} | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  for (const difficulty of Object.keys(
    problemPool.levels,
  ) as FukumenzanDifficulty[]) {
    const entry = problemPool.levels[difficulty].find(
      (candidate) => candidate === identity.seed,
    );
    if (entry !== undefined) {
      return { difficulty, entry };
    }
  }
  return null;
}

export function listFukumenzanPoolProblemIds(
  difficulty: FukumenzanDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export type FukumenzanProblemFeatures = {
  letterCount: number;
  sameLetterColumnCount: number;
};

export function measureFukumenzanProblemFeatures(
  problem: FukumenzanProblem,
): FukumenzanProblemFeatures {
  const { letters, columns } = getFukumenzanEquationStructure(problem);
  return {
    letterCount: letters.length,
    sameLetterColumnCount: columns.filter(
      ({ addendLetters, resultLetter }) =>
        new Set([...addendLetters, resultLetter]).size <
        addendLetters.length + 1,
    ).length,
  };
}

export function findFukumenzanPoolProblemFeatures(
  difficulty: FukumenzanDifficulty,
  problemId: string,
): FukumenzanProblemFeatures | null {
  const entry = findFukumenzanPoolEntryByProblemId(difficulty, problemId);
  return entry
    ? measureFukumenzanProblemFeatures(decodeFukumenzanPoolProblem(entry))
    : null;
}

export const fukumenzanProblemFeatureAxes = [
  {
    id: "letter-count",
    getValue({ letterCount }) {
      return createCountFeatureValue(letterCount);
    },
  },
  {
    id: "same-letter-column-count",
    getValue({ sameLetterColumnCount }) {
      return createCountFeatureValue(sameLetterColumnCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<FukumenzanProblemFeatures>[];

export type FukumenzanProblemFeatureAxisId =
  (typeof fukumenzanProblemFeatureAxes)[number]["id"];
