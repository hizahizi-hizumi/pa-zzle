import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import {
  createMatchstickProblem,
  isMatchstickMoveLimit,
  MATCHSTICK_GENERATOR_VERSION,
  type MatchstickIdentifiedProblem,
  type MatchstickProblem,
  type MatchstickProblemIdentity,
  type MatchstickSolveWorkload,
} from "@/games/matchstick/problem/problem";
import problemPoolJson from "@/games/matchstick/problem/problem-pool.json";
import { countMissingMatchsticks } from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

/**
 * 問題集の1問。動かす本数は、始めの式と答えの式の差から決まる。
 * 2つの回数は `MatchstickDifficultyFeatures` の値。
 */
export type MatchstickProblemPoolEntry = readonly [
  startEquation: string,
  answerEquation: string,
  calculationCount: number,
  unfilteredCalculationCount: number,
];

export type MatchstickPooledProblem = MatchstickIdentifiedProblem & {
  workload: MatchstickSolveWorkload;
};

export type MatchstickProblemPool = {
  generatorVersion: typeof MATCHSTICK_GENERATOR_VERSION;
  levels: Record<MatchstickDifficulty, readonly MatchstickProblemPoolEntry[]>;
};

const { levels } = problemPoolJson as unknown as MatchstickProblemPool;

function getMoveLimit([
  startEquation,
  answerEquation,
]: MatchstickProblemPoolEntry): MatchstickMoveLimit {
  const startBoard = createMatchstickBoard(startEquation);
  const answerBoard = createMatchstickBoard(answerEquation);
  const removedCount = countMissingMatchsticks(startBoard, answerBoard);
  const addedCount = countMissingMatchsticks(answerBoard, startBoard);
  if (removedCount !== addedCount || !isMatchstickMoveLimit(removedCount)) {
    throw new RangeError(
      `Unsupported matchstick move: ${startEquation} to ${answerEquation}`,
    );
  }
  return removedCount;
}

export function toMatchstickPoolIdentity(
  entry: MatchstickProblemPoolEntry,
): MatchstickProblemIdentity {
  return {
    generatorVersion: MATCHSTICK_GENERATOR_VERSION,
    seed: entry[0],
    conditions: { moveLimit: getMoveLimit(entry) },
  };
}

export function toMatchstickPooledProblem(
  entry: MatchstickProblemPoolEntry,
): MatchstickPooledProblem {
  const [, , calculationCount, unfilteredCalculationCount] = entry;
  const identity = toMatchstickPoolIdentity(entry);
  const { moveLimit } = identity.conditions;
  return {
    problem: createMatchstickProblem(identity),
    identity,
    workload: { moveLimit, calculationCount, unfilteredCalculationCount },
  };
}

export function listMatchstickPoolEntries(
  difficulty: MatchstickDifficulty,
): readonly MatchstickProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toMatchstickPoolIdentity);

export function listMatchstickPoolProblemIds(
  difficulty: MatchstickDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findMatchstickPoolEntryByProblemId(
  difficulty: MatchstickDifficulty,
  problemId: string,
): MatchstickProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

/** どちらも、始めの式を見れば数えられる。 */
export type MatchstickProblemFeatures = {
  subtractionCount: number;
  /** いちばん多く使う数字の個数。どの数字も1個ずつなら0。 */
  repeatedDigitCount: number;
};

export function readMatchstickProblemFeatures({
  startBoard,
}: MatchstickProblem): MatchstickProblemFeatures {
  const characters = [...(readMatchstickEquation(startBoard) ?? "")];
  const largestDigitCount = Math.max(
    0,
    ...characters
      .filter((character) => /\d/.test(character))
      .map(
        (digit) => characters.filter((character) => character === digit).length,
      ),
  );
  return {
    subtractionCount: characters.filter((character) => character === "-")
      .length,
    repeatedDigitCount: largestDigitCount === 1 ? 0 : largestDigitCount,
  };
}

export function findMatchstickPoolProblemFeatures(
  difficulty: MatchstickDifficulty,
  problemId: string,
): MatchstickProblemFeatures | null {
  const entry = findMatchstickPoolEntryByProblemId(difficulty, problemId);
  return entry === null
    ? null
    : readMatchstickProblemFeatures(toMatchstickPooledProblem(entry).problem);
}

export const matchstickProblemFeatureAxes = [
  {
    id: "subtraction-count",
    getValue({ subtractionCount }) {
      return createCountFeatureValue(subtractionCount);
    },
  },
  {
    id: "repeated-digit-count",
    getValue({ repeatedDigitCount }) {
      return createCountFeatureValue(repeatedDigitCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<MatchstickProblemFeatures>[];

export type MatchstickProblemFeatureAxisId =
  (typeof matchstickProblemFeatureAxes)[number]["id"];
