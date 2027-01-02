import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import {
  createTangramProblem,
  TANGRAM_GENERATOR_VERSION,
  type TangramIdentifiedProblem,
  type TangramProblemIdentity,
} from "@/games/tangram/problem/problem";
import problemPoolJson from "@/games/tangram/problem/problem-pool.json";
import type { TangramWorkload } from "@/games/tangram/problem/workload";
import { parseTangramOutline } from "@/games/tangram/puzzle/notation";

/**
 * 問題集の1問。identity の `seed` と `initialOrientations` に、生成時に測った `TangramWorkload` の
 * `expectedMisplacementCount` を続ける。
 */
export type TangramProblemPoolEntry = readonly [
  outline: string,
  initialOrientations: string,
  expectedMisplacementCount: number,
];

export type TangramPooledProblem = TangramIdentifiedProblem & {
  workload: TangramWorkload;
};

export type TangramProblemPool = {
  generatorVersion: typeof TANGRAM_GENERATOR_VERSION;
  levels: Record<TangramDifficulty, readonly TangramProblemPoolEntry[]>;
};

const { levels } = problemPoolJson as unknown as TangramProblemPool;

export function toTangramPoolIdentity([
  outline,
  initialOrientations,
]: TangramProblemPoolEntry): TangramProblemIdentity {
  return {
    generatorVersion: TANGRAM_GENERATOR_VERSION,
    seed: outline,
    conditions: { initialOrientations },
  };
}

export function toTangramPooledProblem(
  entry: TangramProblemPoolEntry,
): TangramPooledProblem {
  const identity = toTangramPoolIdentity(entry);
  const [, , expectedMisplacementCount] = entry;
  return {
    problem: createTangramProblem(identity),
    identity,
    workload: { expectedMisplacementCount },
  };
}

export function listTangramPoolEntries(
  difficulty: TangramDifficulty,
): readonly TangramProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toTangramPoolIdentity);

export function listTangramPoolProblemIds(
  difficulty: TangramDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findTangramPoolEntryByProblemId(
  difficulty: TangramDifficulty,
  problemId: string,
): TangramProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

/** `cornerCount` は、影の輪郭の角の数。 */
export type TangramProblemFeatures = { cornerCount: number };

export function findTangramPoolProblemFeatures(
  difficulty: TangramDifficulty,
  problemId: string,
): TangramProblemFeatures | null {
  const entry = findTangramPoolEntryByProblemId(difficulty, problemId);
  return entry === null
    ? null
    : { cornerCount: parseTangramOutline(entry[0]).length };
}

export const tangramProblemFeatureAxes = [
  {
    id: "silhouette-corner",
    getValue({ cornerCount }) {
      return createCountFeatureValue(cornerCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<TangramProblemFeatures>[];

export type TangramProblemFeatureAxisId =
  (typeof tangramProblemFeatureAxes)[number]["id"];
