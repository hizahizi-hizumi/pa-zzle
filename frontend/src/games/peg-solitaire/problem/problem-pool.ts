import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import {
  assertPegSolitaireProblem,
  PEG_SOLITAIRE_GENERATOR_VERSION,
  type PegSolitaireIdentifiedProblem,
  type PegSolitaireProblem,
  type PegSolitaireProblemIdentity,
} from "@/games/peg-solitaire/problem/problem";
import problemPoolJson from "@/games/peg-solitaire/problem/problem-pool.json";
import type { PegSolitaireWorkload } from "@/games/peg-solitaire/problem/workload";
import { countPegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import { countPegSolitaireClusters } from "@/games/peg-solitaire/puzzle/clusters";
import {
  type PegSolitaireGrid,
  parsePegSolitaireGrid,
} from "@/games/peg-solitaire/puzzle/grid-notation";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。
 * - `encodedPegs`: 始めの並び。`parsePegSolitaireGrid` の行を `/` でつなぐ。
 * - `readPositionCount`: `PegSolitaireWorkload` の値。
 */
export type PegSolitaireProblemPoolEntry = readonly [
  encodedPegs: string,
  readPositionCount: number,
];

export type PegSolitairePooledProblem = PegSolitaireIdentifiedProblem & {
  workload: PegSolitaireWorkload;
};

type PegSolitaireProblemPool = {
  generatorVersion: typeof PEG_SOLITAIRE_GENERATOR_VERSION;
  levels: Record<
    PegSolitaireDifficulty,
    readonly PegSolitaireProblemPoolEntry[]
  >;
};

const { levels } = problemPoolJson as unknown as PegSolitaireProblemPool;

const rowSeparator = "/";

function decodePegs(encodedPegs: string): PegSolitaireGrid {
  return parsePegSolitaireGrid(encodedPegs.split(rowSeparator));
}

function toPoolIdentity([
  encodedPegs,
]: PegSolitaireProblemPoolEntry): PegSolitaireProblemIdentity {
  return {
    generatorVersion: PEG_SOLITAIRE_GENERATOR_VERSION,
    seed: encodedPegs,
    conditions: {
      pegCount: countPegSolitairePegs(decodePegs(encodedPegs).pegs),
    },
  };
}

export function toPegSolitairePooledProblem(
  entry: PegSolitaireProblemPoolEntry,
): PegSolitairePooledProblem {
  const [encodedPegs, readPositionCount] = entry;
  const { board, pegs } = decodePegs(encodedPegs);
  const problem = { board, initialPegs: pegs };
  assertPegSolitaireProblem(problem);
  return {
    problem,
    identity: toPoolIdentity(entry),
    workload: { pegCount: countPegSolitairePegs(pegs), readPositionCount },
  };
}

export function listPegSolitairePoolEntries(
  difficulty: PegSolitaireDifficulty,
): readonly PegSolitaireProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toPoolIdentity);

export function listPegSolitairePoolProblemIds(
  difficulty: PegSolitaireDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findPegSolitairePoolEntryByProblemId(
  difficulty: PegSolitaireDifficulty,
  problemId: string,
): PegSolitaireProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type PegSolitaireProblemFeatures = {
  pegCount: number;
  clusterCount: number;
};

function readProblemFeatures({
  board,
  initialPegs,
}: PegSolitaireProblem): PegSolitaireProblemFeatures {
  return {
    pegCount: countPegSolitairePegs(initialPegs),
    clusterCount: countPegSolitaireClusters(board, initialPegs),
  };
}

export function findPegSolitairePoolProblemFeatures(
  difficulty: PegSolitaireDifficulty,
  problemId: string,
): PegSolitaireProblemFeatures | null {
  const entry = findPegSolitairePoolEntryByProblemId(difficulty, problemId);
  return entry === null
    ? null
    : readProblemFeatures(toPegSolitairePooledProblem(entry).problem);
}

export const pegSolitaireProblemFeatureAxes = [
  {
    id: "peg-count",
    getValue({ pegCount }) {
      return createCountFeatureValue(pegCount);
    },
  },
  {
    id: "cluster-count",
    getValue({ clusterCount }) {
      return createCountFeatureValue(clusterCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<PegSolitaireProblemFeatures>[];

export type PegSolitaireProblemFeatureAxisId =
  (typeof pegSolitaireProblemFeatureAxes)[number]["id"];
