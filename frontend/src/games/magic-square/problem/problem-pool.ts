import type { MagicSquareDifficulty } from "@/games/magic-square/difficulty";
import {
  countMagicSquareSeedEmptyLines,
  createMagicSquareSolveWorkload,
  isMagicSquareBoardSize,
  type MAGIC_SQUARE_GENERATOR_VERSION,
  type MagicSquareIdentifiedProblem,
  type MagicSquareProblemIdentity,
  type MagicSquareSolveWorkload,
  restoreMagicSquareProblem,
  summarizeMagicSquareSeed,
} from "@/games/magic-square/problem/problem";
import problemPoolJson from "@/games/magic-square/problem/problem-pool.json";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

export type MagicSquareProblemPoolEntry = readonly [
  seed: string,
  stuckPlaceCount: number,
  tier3PlaceCount: number,
  stuckSweepTotal: number,
];

export type MagicSquarePooledProblem = MagicSquareIdentifiedProblem & {
  workload: MagicSquareSolveWorkload;
};

type MagicSquareProblemPool = {
  generatorVersion: typeof MAGIC_SQUARE_GENERATOR_VERSION;
  difficultyModelVersion: string;
  levels: Record<MagicSquareDifficulty, readonly MagicSquareProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as MagicSquareProblemPool;

export function toMagicSquarePoolIdentity([
  seed,
]: MagicSquareProblemPoolEntry): MagicSquareProblemIdentity {
  const { size } = summarizeMagicSquareSeed(seed);
  if (!isMagicSquareBoardSize(size)) {
    throw new RangeError(`Unsupported magic square pool entry: ${seed}`);
  }
  return {
    generatorVersion: problemPool.generatorVersion,
    seed,
    conditions: { size },
  };
}

export function restoreMagicSquarePoolEntry(
  entry: MagicSquareProblemPoolEntry,
): MagicSquarePooledProblem {
  const identified = restoreMagicSquareProblem(
    toMagicSquarePoolIdentity(entry),
  );
  const [, stuckPlaceCount, tier3PlaceCount, stuckSweepTotal] = entry;
  return {
    ...identified,
    workload: createMagicSquareSolveWorkload(identified.problem, {
      stuckPlaceCount,
      tier3PlaceCount,
      stuckSweepTotal,
    }),
  };
}

export function listMagicSquarePoolEntries(
  difficulty: MagicSquareDifficulty,
): readonly MagicSquareProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex<
  MagicSquareDifficulty,
  MagicSquareProblemPoolEntry
>(problemPool.levels, toMagicSquarePoolIdentity);

export function listMagicSquarePoolProblemIds(
  difficulty: MagicSquareDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findMagicSquarePoolEntryByProblemId(
  difficulty: MagicSquareDifficulty,
  problemId: string,
): MagicSquareProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type MagicSquareProblemFeatures = {
  size: number;
  givenCount: number;
  emptyLineCount: number;
};

export function findMagicSquarePoolProblemFeatures(
  difficulty: MagicSquareDifficulty,
  problemId: string,
): MagicSquareProblemFeatures | null {
  const entry = findMagicSquarePoolEntryByProblemId(difficulty, problemId);
  if (entry === null) {
    return null;
  }
  const [seed] = entry;
  return {
    ...summarizeMagicSquareSeed(seed),
    emptyLineCount: countMagicSquareSeedEmptyLines(seed),
  };
}

export const magicSquareProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
  {
    id: "given-count",
    getValue({ givenCount }) {
      return createCountFeatureValue(givenCount);
    },
  },
  {
    id: "empty-line-count",
    getValue({ emptyLineCount }) {
      return createCountFeatureValue(emptyLineCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<MagicSquareProblemFeatures>[];

export type MagicSquareProblemFeatureAxisId =
  (typeof magicSquareProblemFeatureAxes)[number]["id"];

function getMagicSquareProblemPoolDifficultyModelVersion(): string {
  return problemPool.difficultyModelVersion;
}

export const _private = { getMagicSquareProblemPoolDifficultyModelVersion };
