import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  type NumberSnakeDifficulty,
  numberSnakeHidingConditionsByDifficulty,
} from "@/games/number-snake/difficulty";
import {
  decodeNumberSnakeProblem,
  type EncodedPath,
  readNumberSnakeEncodedPathFeatures,
} from "@/games/number-snake/problem/encoded-path";
import {
  NUMBER_SNAKE_GENERATOR_VERSION,
  type NumberSnakeBoardSize,
  type NumberSnakeIdentifiedProblem,
  type NumberSnakeProblemFeatures,
  type NumberSnakeProblemIdentity,
  type NumberSnakeSolveWorkload,
} from "@/games/number-snake/problem/problem";
import problemPoolJson from "@/games/number-snake/problem/problem-pool.json";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。
 * - `candidateNumber`: 候補番号。identity の seed にする。
 * - `hidingConditionIndex`: レベルごとの数字の隠し方（`numberSnakeHidingConditionsByDifficulty`）の番号。
 * - 残りは解くときの量（`NumberSnakeSolveWorkload`）。
 */
export type NumberSnakeProblemPoolEntry = readonly [
  candidateNumber: number,
  hidingConditionIndex: number,
  encodedPath: EncodedPath,
  cellReadingCount: number,
  immediateContradictionCount: number,
  lookaheadCount: number,
  heldNumberCount: number,
];

export type NumberSnakePooledProblem = NumberSnakeIdentifiedProblem & {
  workload: NumberSnakeSolveWorkload;
};

export type NumberSnakeProblemPool = {
  generatorVersion: typeof NUMBER_SNAKE_GENERATOR_VERSION;
  levels: Record<NumberSnakeDifficulty, readonly NumberSnakeProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as NumberSnakeProblemPool;

export function toNumberSnakePoolIdentity(
  [
    candidateNumber,
    hidingConditionIndex,
    encodedPath,
  ]: NumberSnakeProblemPoolEntry,
  difficulty: NumberSnakeDifficulty,
): NumberSnakeProblemIdentity {
  const hidingConditions =
    numberSnakeHidingConditionsByDifficulty[difficulty][hidingConditionIndex];
  if (!hidingConditions) {
    throw new RangeError(
      `Unknown Number Snake hiding condition: ${hidingConditionIndex}`,
    );
  }
  return {
    generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      size: readNumberSnakeEncodedPathFeatures(encodedPath)
        .size as NumberSnakeBoardSize,
      ...hidingConditions,
    },
  };
}

export function toNumberSnakePooledProblem(
  entry: NumberSnakeProblemPoolEntry,
  difficulty: NumberSnakeDifficulty,
): NumberSnakePooledProblem {
  const [
    ,
    ,
    encodedPath,
    cellReadingCount,
    immediateContradictionCount,
    lookaheadCount,
    heldNumberCount,
  ] = entry;
  const problem = decodeNumberSnakeProblem(encodedPath);
  return {
    problem,
    identity: toNumberSnakePoolIdentity(entry, difficulty),
    workload: {
      hiddenNumberCount: problem.board.givens.filter(
        (number) => number === null,
      ).length,
      cellReadingCount,
      immediateContradictionCount,
      lookaheadCount,
      heldNumberCount,
    },
  };
}

export function toNumberSnakePoolEntry(
  {
    candidateNumber,
    hidingConditionIndex,
  }: { candidateNumber: number; hidingConditionIndex: number },
  encodedPath: EncodedPath,
  {
    cellReadingCount,
    immediateContradictionCount,
    lookaheadCount,
    heldNumberCount,
  }: NumberSnakeSolveWorkload,
): NumberSnakeProblemPoolEntry {
  return [
    candidateNumber,
    hidingConditionIndex,
    encodedPath,
    cellReadingCount,
    immediateContradictionCount,
    lookaheadCount,
    heldNumberCount,
  ];
}

export function listNumberSnakePoolEntries(
  difficulty: NumberSnakeDifficulty,
): readonly NumberSnakeProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toNumberSnakePoolIdentity,
);

export function listNumberSnakePoolProblemIds(
  difficulty: NumberSnakeDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findNumberSnakePoolEntryByProblemId(
  difficulty: NumberSnakeDifficulty,
  problemId: string,
): NumberSnakeProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export function findNumberSnakePoolProblemFeatures(
  difficulty: NumberSnakeDifficulty,
  problemId: string,
): NumberSnakeProblemFeatures | null {
  const entry = findNumberSnakePoolEntryByProblemId(difficulty, problemId);
  return entry ? readNumberSnakeEncodedPathFeatures(entry[2]) : null;
}

export const numberSnakeProblemFeatureAxes = [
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
    id: "longest-hidden-run",
    getValue({ longestHiddenRunLength }) {
      return createCountFeatureValue(longestHiddenRunLength);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<NumberSnakeProblemFeatures>[];

export type NumberSnakeProblemFeatureAxisId =
  (typeof numberSnakeProblemFeatureAxes)[number]["id"];
