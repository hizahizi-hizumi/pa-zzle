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
import {
  countPegSolitairePegs,
  type PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import { countPegSolitaireClusters } from "@/games/peg-solitaire/puzzle/clusters";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import {
  formatPegSolitaireGrid,
  parsePegSolitaireGrid,
} from "@/games/peg-solitaire/puzzle/grid-notation";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。
 * - `encodedPegs`: 十字の33穴の盤の、始めの並び。`formatPegSolitaireGrid` の行から、穴の無い所の空白を除いて `/` でつなぐ。
 * - `readPositionCount`: `PegSolitaireWorkload` の値。
 */
export type PegSolitaireProblemPoolEntry = readonly [
  encodedPegs: string,
  readPositionCount: number,
];

export type PegSolitairePooledProblem = PegSolitaireIdentifiedProblem & {
  workload: PegSolitaireWorkload;
};

export type PegSolitaireProblemPool = {
  generatorVersion: typeof PEG_SOLITAIRE_GENERATOR_VERSION;
  levels: Record<
    PegSolitaireDifficulty,
    readonly PegSolitaireProblemPoolEntry[]
  >;
};

const { levels } = problemPoolJson as unknown as PegSolitaireProblemPool;

const ROW_SEPARATOR = "/";

export function encodePegSolitairePegs(pegs: PegSolitairePegs): string {
  return formatPegSolitaireGrid({ board: pegSolitaireCrossBoard, pegs })
    .map((row) => row.trim())
    .join(ROW_SEPARATOR);
}

export function decodePegSolitairePegs(encodedPegs: string): PegSolitairePegs {
  return parsePegSolitaireGrid([encodedPegs.replaceAll(ROW_SEPARATOR, "")])
    .pegs;
}

function toPoolIdentity([
  encodedPegs,
]: PegSolitaireProblemPoolEntry): PegSolitaireProblemIdentity {
  return {
    generatorVersion: PEG_SOLITAIRE_GENERATOR_VERSION,
    seed: encodedPegs,
    conditions: {
      pegCount: countPegSolitairePegs(decodePegSolitairePegs(encodedPegs)),
    },
  };
}

export function toPegSolitairePooledProblem(
  entry: PegSolitaireProblemPoolEntry,
): PegSolitairePooledProblem {
  const [encodedPegs, readPositionCount] = entry;
  const initialPegs = decodePegSolitairePegs(encodedPegs);
  const problem = { board: pegSolitaireCrossBoard, initialPegs };
  assertPegSolitaireProblem(problem);
  return {
    problem,
    identity: toPoolIdentity(entry),
    workload: {
      pegCount: countPegSolitairePegs(initialPegs),
      readPositionCount,
    },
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
