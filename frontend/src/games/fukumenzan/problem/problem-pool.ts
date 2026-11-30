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
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

/** 問題集の1問。式の文字列（例 `BYK+KTK=TKHH`）で、identity の `seed` と同じ。 */
export type FukumenzanProblemPoolEntry = string;

/** 問題集の1問と、基準時間に使う作業の量。場合分けの回数は問題集のレベルから決まる。 */
export type FukumenzanPooledProblem = FukumenzanIdentifiedProblem & {
  workload: FukumenzanWorkload;
};

export type FukumenzanProblemPool = {
  generatorVersion: typeof FUKUMENZAN_GENERATOR_VERSION;
  /** レベルごとの、約束した読み手が問題集の問題を解くのに要る場合分けの回数。生成時にレベルの読みの段から書く。 */
  splitCounts: Record<FukumenzanDifficulty, number>;
  levels: Record<FukumenzanDifficulty, readonly FukumenzanProblemPoolEntry[]>;
};

/** 生成時に一意解とレベルを確かめた問題集（`generate:fukumenzan-pool`）。 */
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

/** そのレベルの問題集の問題を、約束した読み手が解くのに要る場合分けの回数。 */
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

/** 難易度の問題集から問題 ID で1問を探す。問題集に無い ID・別の難易度の ID には `null` を返す。 */
export function findFukumenzanPoolEntryByProblemId(
  difficulty: FukumenzanDifficulty,
  problemId: string,
): FukumenzanProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

/** identity に一致する問題集の1問とそのレベルを探す。生成器の版が違う identity・問題集に無い identity には `null` を返す。 */
export function findFukumenzanPoolEntry(
  identity: FukumenzanProblemIdentity,
): {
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

/**
 * 始めたときの式を見れば分かる、問題の特徴。
 * - `letterCount`: 式に出る文字の種類。
 * - `sameLetterColumnCount`: 答えの行を含めて右をそろえた桁のうち、同じ文字が2回以上出る桁の数。
 */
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

/** 難易度の問題集の1問の特徴を求める。問題集に無い ID・別の難易度の ID には `null` を返す。 */
export function findFukumenzanPoolProblemFeatures(
  difficulty: FukumenzanDifficulty,
  problemId: string,
): FukumenzanProblemFeatures | null {
  const entry = findFukumenzanPoolEntryByProblemId(difficulty, problemId);
  return entry
    ? measureFukumenzanProblemFeatures(decodeFukumenzanPoolProblem(entry))
    : null;
}

/** 図鑑の絞り込みで問題を分ける特徴の軸。 */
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
