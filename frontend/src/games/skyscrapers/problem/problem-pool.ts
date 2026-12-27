import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import {
  assertSkyscrapersProblem,
  SKYSCRAPERS_GENERATOR_VERSION,
  type SkyscrapersGenerationConditions,
  type SkyscrapersIdentifiedProblem,
  type SkyscrapersProblemIdentity,
  type SkyscrapersSolveWorkload,
} from "@/games/skyscrapers/problem/problem";
import problemPoolJson from "@/games/skyscrapers/problem/problem-pool.json";
import {
  parseSkyscrapersBoard,
  skyscrapersSides,
} from "@/games/skyscrapers/puzzle/board";

const percent = 100;

/**
 * 問題集の1問。生成条件と候補番号は identity を作るためのもので、盤面は生成し直さずに遊ぶために持つ。
 * - `candidateNumber`: レベル × 1,000,000 + そのレベルの流れの中の番号。identity の seed にする。
 * - `encodedBoard`: 外の数字の記法（`parseSkyscrapersBoard`）。
 * - `lightStallCount` / `heavyStallCount` / `crossCheckCount`: 生成時の分析結果（`SkyscrapersSolveWorkload`）。
 */
export type SkyscrapersProblemPoolEntry = readonly [
  candidateNumber: number,
  readingWeightLimit: SkyscrapersGenerationConditions["readingWeightLimit"],
  crossCheckRounds: SkyscrapersGenerationConditions["crossCheckRounds"],
  clueKeepPercent: number,
  encodedBoard: string,
  lightStallCount: number,
  heavyStallCount: number,
  crossCheckCount: number,
];

export type SkyscrapersPooledProblem = SkyscrapersIdentifiedProblem & {
  workload: SkyscrapersSolveWorkload;
};

export type SkyscrapersProblemPool = {
  generatorVersion: typeof SKYSCRAPERS_GENERATOR_VERSION;
  difficultyModelVersion: string;
  levels: Record<SkyscrapersDifficulty, readonly SkyscrapersProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as SkyscrapersProblemPool;

function getEncodedBoardSize(encodedBoard: string): number {
  return encodedBoard.length / skyscrapersSides.length;
}

export function toSkyscrapersPoolIdentity([
  candidateNumber,
  readingWeightLimit,
  crossCheckRounds,
  clueKeepPercent,
  encodedBoard,
]: SkyscrapersProblemPoolEntry): SkyscrapersProblemIdentity {
  return {
    generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      size: getEncodedBoardSize(
        encodedBoard,
      ) as SkyscrapersGenerationConditions["size"],
      readingWeightLimit,
      crossCheckRounds,
      clueKeepRatio: (clueKeepPercent /
        percent) as SkyscrapersGenerationConditions["clueKeepRatio"],
    },
  };
}

export function toSkyscrapersPooledProblem(
  entry: SkyscrapersProblemPoolEntry,
): SkyscrapersPooledProblem {
  const [
    ,
    ,
    ,
    ,
    encodedBoard,
    lightStallCount,
    heavyStallCount,
    crossCheckCount,
  ] = entry;
  const problem = { board: parseSkyscrapersBoard(encodedBoard) };
  assertSkyscrapersProblem(problem);
  return {
    problem,
    identity: toSkyscrapersPoolIdentity(entry),
    workload: {
      buildingCount: problem.board.size ** 2,
      lightStallCount,
      heavyStallCount,
      crossCheckCount,
    },
  };
}

export function listSkyscrapersPoolEntries(
  difficulty: SkyscrapersDifficulty,
): readonly SkyscrapersProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toSkyscrapersPoolIdentity,
);

export function listSkyscrapersPoolProblemIds(
  difficulty: SkyscrapersDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findSkyscrapersPoolEntryByProblemId(
  difficulty: SkyscrapersDifficulty,
  problemId: string,
): SkyscrapersProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, SkyscrapersProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, SkyscrapersProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [String(entry[0]), entry]),
  );
  return entriesBySeed;
}

export function findSkyscrapersPoolEntry(
  identity: SkyscrapersProblemIdentity,
): SkyscrapersProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  if (!entry) {
    return null;
  }
  const { conditions } = toSkyscrapersPoolIdentity(entry);
  const matches = (
    Object.keys(conditions) as (keyof SkyscrapersGenerationConditions)[]
  ).every((key) => conditions[key] === identity.conditions[key]);
  return matches ? entry : null;
}

export type SkyscrapersProblemFeatures = {
  size: number;
  clueCount: number;
  oneClueCount: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法の文字を数える。 */
export function readSkyscrapersEncodedBoardFeatures(
  encodedBoard: string,
): SkyscrapersProblemFeatures {
  const notations = Array.from(encodedBoard);
  return {
    size: getEncodedBoardSize(encodedBoard),
    clueCount: notations.filter((notation) => notation !== "0").length,
    oneClueCount: notations.filter((notation) => notation === "1").length,
  };
}

export function findSkyscrapersPoolProblemFeatures(
  difficulty: SkyscrapersDifficulty,
  problemId: string,
): SkyscrapersProblemFeatures | null {
  const entry = findSkyscrapersPoolEntryByProblemId(difficulty, problemId);
  return entry ? readSkyscrapersEncodedBoardFeatures(entry[4]) : null;
}

export const skyscrapersProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
  {
    id: "clue-count",
    getValue({ clueCount }) {
      return createCountFeatureValue(clueCount);
    },
  },
  {
    id: "one-clue-count",
    getValue({ oneClueCount }) {
      return createCountFeatureValue(oneClueCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<SkyscrapersProblemFeatures>[];

export type SkyscrapersProblemFeatureAxisId =
  (typeof skyscrapersProblemFeatureAxes)[number]["id"];

export const _private = { problemPool };
