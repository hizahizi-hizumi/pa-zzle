import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";
import type { SolitaireDifficulty } from "@/games/solitaire/difficulty";
import { generateSolitaireProblem } from "@/games/solitaire/problem/generator";
import {
  createSolitaireProblemIdentity,
  type SOLITAIRE_GENERATOR_VERSION,
  type SolitaireIdentifiedProblem,
  type SolitaireProblem,
  type SolitaireProblemIdentity,
} from "@/games/solitaire/problem/problem";
import problemPoolJson from "@/games/solitaire/problem/problem-pool.json";
import type { SolitaireSolveWorkload } from "@/games/solitaire/problem/workload";
import {
  getSolitaireCardRank,
  SOLITAIRE_KING_RANK,
} from "@/games/solitaire/puzzle/card";

/**
 * 事前生成した問題集の1問。候補番号（identity の `seed` を数にしたもの）と、作業の量の `extraMoveCount` の組。
 * 配り方は候補番号から配り直せるので、問題を復元するのに分析を走らせない。作業の量は解き筋を探さないと求まらないので、
 * 生成のときに数えて持つ。各レベルの並びは候補番号の順（`scripts/generate-solitaire-problem-pool.ts`）。
 */
export type SolitaireProblemPoolEntry = readonly [
  candidate: number,
  extraMoveCount: number,
];

export type SolitaireProblemPool = {
  generatorVersion: typeof SOLITAIRE_GENERATOR_VERSION;
  levels: Record<SolitaireDifficulty, readonly SolitaireProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as SolitaireProblemPool;

export type SolitairePooledProblem = SolitaireIdentifiedProblem & {
  workload: SolitaireSolveWorkload;
};

export function decodeSolitairePoolEntry([
  candidate,
]: SolitaireProblemPoolEntry): SolitaireProblemIdentity {
  return createSolitaireProblemIdentity(String(candidate));
}

export function restoreSolitairePoolEntry(
  entry: SolitaireProblemPoolEntry,
): SolitairePooledProblem {
  const [, extraMoveCount] = entry;
  return {
    ...generateSolitaireProblem(decodeSolitairePoolEntry(entry)),
    workload: { extraMoveCount },
  };
}

export function listSolitairePoolEntries(
  difficulty: SolitaireDifficulty,
): readonly SolitaireProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  decodeSolitairePoolEntry,
);

/** 問題集の並び順で返す。 */
export function listSolitairePoolProblemIds(
  difficulty: SolitaireDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

/** 問題集に無い ID・別の難易度の ID には `null` を返す。 */
export function findSolitairePoolEntryByProblemId(
  difficulty: SolitaireDifficulty,
  problemId: string,
): SolitaireProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

/**
 * 配った列の28枚を見れば分かる、問題の特徴。どちらも列ごとに数えて足し、同じ札は1回だけ数える。
 * - `cardsInFrontOfAce`: 列の一番奥の A より手前にある札の数。列に A が無ければ 0。
 * - `cardsBehindKing`: 列の一番手前の K より奥にある札の数。列に K が無ければ 0。
 */
export type SolitaireProblemFeatures = {
  cardsInFrontOfAce: number;
  cardsBehindKing: number;
};

function measureSolitaireProblemFeatures({
  columns,
}: SolitaireProblem): SolitaireProblemFeatures {
  let cardsInFrontOfAce = 0;
  let cardsBehindKing = 0;
  for (const column of columns) {
    const ranks = column.map(getSolitaireCardRank);
    const deepestAce = ranks.indexOf(1);
    const topKing = ranks.lastIndexOf(SOLITAIRE_KING_RANK);
    cardsInFrontOfAce += deepestAce < 0 ? 0 : column.length - 1 - deepestAce;
    cardsBehindKing += Math.max(topKing, 0);
  }
  return { cardsInFrontOfAce, cardsBehindKing };
}

export function findSolitairePoolProblemFeatures(
  difficulty: SolitaireDifficulty,
  problemId: string,
): SolitaireProblemFeatures | null {
  const entry = findSolitairePoolEntryByProblemId(difficulty, problemId);
  return entry
    ? measureSolitaireProblemFeatures(restoreSolitairePoolEntry(entry).problem)
    : null;
}

export const solitaireProblemFeatureAxes = [
  {
    id: "cards-in-front-of-ace",
    getValue({ cardsInFrontOfAce }) {
      return createCountFeatureValue(cardsInFrontOfAce);
    },
  },
  {
    id: "cards-behind-king",
    getValue({ cardsBehindKing }) {
      return createCountFeatureValue(cardsBehindKing);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<SolitaireProblemFeatures>[];

export type SolitaireProblemFeatureAxisId =
  (typeof solitaireProblemFeatureAxes)[number]["id"];

export const _private = { measureSolitaireProblemFeatures };
