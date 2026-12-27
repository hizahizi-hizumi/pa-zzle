import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  createMake24ProblemIdentity,
  type MAKE_24_GENERATOR_VERSION,
  type Make24FormStage,
  type Make24IdentifiedProblem,
  type Make24Problem,
  type Make24ProblemIdentity,
  type Make24SolveWorkload,
  type Make24WrittenTokenCount,
  measureMake24AverageFirstCalculationMisses,
} from "@/games/make-24/problem/problem";
import problemPoolJson from "@/games/make-24/problem/problem-pool.json";
import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/rules";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。小さい順に並べた4つの数と、生成時の分析結果
 * （`formStage`・`reachableFirstCalculationCount`・`firstCalculationCount`・`writtenTokenCount`）。
 */
export type Make24ProblemPoolEntry = readonly [
  first: number,
  second: number,
  third: number,
  fourth: number,
  formStage: Make24FormStage,
  reachableFirstCalculationCount: number,
  firstCalculationCount: number,
  writtenTokenCount: Make24WrittenTokenCount,
];

export type Make24PooledProblem = Make24IdentifiedProblem & {
  workload: Make24SolveWorkload;
};

export type Make24ProblemPool = {
  generatorVersion: typeof MAKE_24_GENERATOR_VERSION;
  levels: Record<Make24Difficulty, readonly Make24ProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as Make24ProblemPool;

function toMake24PoolProblem(entry: Make24ProblemPoolEntry): Make24Problem {
  return { numbers: entry.slice(0, MAKE_24_CARD_COUNT) };
}

export function toMake24PoolIdentity(
  entry: Make24ProblemPoolEntry,
): Make24ProblemIdentity {
  return createMake24ProblemIdentity(toMake24PoolProblem(entry));
}

export function toMake24PooledProblem(
  entry: Make24ProblemPoolEntry,
): Make24PooledProblem {
  const [
    ,
    ,
    ,
    ,
    formStage,
    reachableFirstCalculationCount,
    firstCalculationCount,
    writtenTokenCount,
  ] = entry;
  return {
    problem: toMake24PoolProblem(entry),
    identity: toMake24PoolIdentity(entry),
    workload: {
      formStage,
      averageFirstCalculationMisses: measureMake24AverageFirstCalculationMisses(
        {
          reachableFirstCalculationCount,
          firstCalculationCount,
        },
      ),
      writtenTokenCount,
    },
  };
}

export function listMake24PoolEntries(
  difficulty: Make24Difficulty,
): readonly Make24ProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toMake24PoolIdentity,
);

export function listMake24PoolProblemIds(
  difficulty: Make24Difficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findMake24PoolEntryByProblemId(
  difficulty: Make24Difficulty,
  problemId: string,
): Make24ProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, Make24ProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, Make24ProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [toMake24PoolIdentity(entry).seed, entry]),
  );
  return entriesBySeed;
}

export function findMake24PoolEntry(
  identity: Make24ProblemIdentity,
): Make24ProblemPoolEntry | null {
  return getEntriesBySeed().get(identity.seed) ?? null;
}

export type Make24ProblemFeatures = {
  twoDigitNumberCount: number;
  oddNumberCount: number;
};

function measureMake24ProblemFeatures({
  numbers,
}: Make24Problem): Make24ProblemFeatures {
  return {
    twoDigitNumberCount: numbers.filter((number) => number >= 10).length,
    oddNumberCount: numbers.filter((number) => number % 2 === 1).length,
  };
}

export function findMake24PoolProblemFeatures(
  difficulty: Make24Difficulty,
  problemId: string,
): Make24ProblemFeatures | null {
  const entry = findMake24PoolEntryByProblemId(difficulty, problemId);
  return entry
    ? measureMake24ProblemFeatures(toMake24PoolProblem(entry))
    : null;
}

export const make24ProblemFeatureAxes = [
  {
    id: "two-digit-number-count",
    getValue({ twoDigitNumberCount }) {
      return createCountFeatureValue(twoDigitNumberCount);
    },
  },
  {
    id: "odd-number-count",
    getValue({ oddNumberCount }) {
      return createCountFeatureValue(oddNumberCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<Make24ProblemFeatures>[];

export type Make24ProblemFeatureAxisId =
  (typeof make24ProblemFeatureAxes)[number]["id"];
