import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import type { WadoKaichinLevelFeatures } from "@/games/wado-kaichin/problem/difficulty-analysis";
import {
  createWadoKaichinProblemIdentity,
  parseWadoKaichinSurroundings,
  type WADO_KAICHIN_GENERATOR_VERSION,
  type WadoKaichinIdentifiedProblem,
  type WadoKaichinProblemIdentity,
  type WadoKaichinSolveWorkload,
} from "@/games/wado-kaichin/problem/problem";
import problemPoolJson from "@/games/wado-kaichin/problem/problem-pool.json";

/** 問題集の1問。まわりの漢字を左・上・右・下の順に並べた4字と、そのうち10画以上の漢字の数と、分類に使った特徴。 */
export type WadoKaichinProblemPoolEntry = readonly [
  surroundings: string,
  manyStrokeKanjiCount: number,
  earliestRank: number,
  secondRank: number,
  fewestContinuationCount: number,
  twoPlaceDecoyCount: number,
];

export type WadoKaichinProblemPool = {
  generatorVersion: typeof WADO_KAICHIN_GENERATOR_VERSION;
  levels: Record<WadoKaichinDifficulty, readonly WadoKaichinProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as WadoKaichinProblemPool;

export type WadoKaichinPooledProblem = WadoKaichinIdentifiedProblem & {
  workload: WadoKaichinSolveWorkload;
};

export function toWadoKaichinPooledProblem([
  surroundings,
  ,
  earliestRank,
  secondRank,
  fewestContinuationCount,
]: WadoKaichinProblemPoolEntry): WadoKaichinPooledProblem {
  const problem = { surroundings: parseWadoKaichinSurroundings(surroundings) };
  return {
    problem,
    identity: createWadoKaichinProblemIdentity(problem),
    workload: { earliestRank, secondRank, fewestContinuationCount },
  };
}

export function getWadoKaichinPoolLevelFeatures([
  ,
  ,
  earliestRank,
  secondRank,
  fewestContinuationCount,
  twoPlaceDecoyCount,
]: WadoKaichinProblemPoolEntry): WadoKaichinLevelFeatures {
  return {
    earliestRank,
    secondRank,
    fewestContinuationCount,
    twoPlaceDecoyCount,
  };
}

function toPoolIdentity(
  entry: WadoKaichinProblemPoolEntry,
): WadoKaichinProblemIdentity {
  return toWadoKaichinPooledProblem(entry).identity;
}

export function listWadoKaichinPoolEntries(
  difficulty: WadoKaichinDifficulty,
): readonly WadoKaichinProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(problemPool.levels, toPoolIdentity);

export function listWadoKaichinPoolProblemIds(
  difficulty: WadoKaichinDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findWadoKaichinPoolEntryByProblemId(
  difficulty: WadoKaichinDifficulty,
  problemId: string,
): WadoKaichinProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, WadoKaichinProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, WadoKaichinProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [toPoolIdentity(entry).seed, entry]),
  );
  return entriesBySeed;
}

export function findWadoKaichinPoolEntry({
  seed,
}: WadoKaichinProblemIdentity): WadoKaichinProblemPoolEntry | null {
  return getEntriesBySeed().get(seed) ?? null;
}

export type WadoKaichinProblemFeatures = {
  manyStrokeKanjiCount: number;
};

export function findWadoKaichinPoolProblemFeatures(
  difficulty: WadoKaichinDifficulty,
  problemId: string,
): WadoKaichinProblemFeatures | null {
  const entry = findWadoKaichinPoolEntryByProblemId(difficulty, problemId);
  return entry ? { manyStrokeKanjiCount: entry[1] } : null;
}

export const wadoKaichinProblemFeatureAxes = [
  {
    id: "many-stroke-kanji-count",
    getValue({ manyStrokeKanjiCount }) {
      return createCountFeatureValue(manyStrokeKanjiCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<WadoKaichinProblemFeatures>[];

export type WadoKaichinProblemFeatureAxisId =
  (typeof wadoKaichinProblemFeatureAxes)[number]["id"];
