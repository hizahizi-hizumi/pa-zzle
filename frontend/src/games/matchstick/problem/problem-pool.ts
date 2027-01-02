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

/** 問題集の1問。動かす本数は、始めの式と答えの式の差から決まる。 */
export type MatchstickProblemPoolEntry = readonly [
  startEquation: string,
  answerEquation: string,
  calculationCount: MatchstickSolveWorkload["calculationCount"],
];

export type MatchstickPooledProblem = MatchstickIdentifiedProblem & {
  workload: MatchstickSolveWorkload;
};

const levels: Record<
  MatchstickDifficulty,
  readonly MatchstickProblemPoolEntry[]
> = {
  "1": [
    ["1-1=8", "7-1=6", 2.5],
    ["1-34=33", "1=34-33", 3.5],
    ["0+9-7=8", "6+9-7=8", 3],
  ],
  "2": [
    ["5-19=17", "5+12=17", 7],
    ["1+2=2-4", "1-2=2-3", 8.5],
    ["2+1+4=1", "2+1+1=4", 9.5],
  ],
  "3": [
    ["10+7=6", "10-4=6", 14.5],
    ["52-2=93", "52-2=50", 13.5],
    ["55+26=3", "35-26=9", 17],
  ],
  "4": [
    ["12-16=7", "12=19-7", 22.5],
    ["10+8=1", "10-6=4", 22.5],
    ["84-4=29", "24+4=28", 30.5],
  ],
  "5": [
    ["12-28=9", "12=20-8", 45],
    ["62+8=13", "82-9=73", 50],
    ["2+35=53", "2+95=97", 35.5],
  ],
};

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
  const [, , calculationCount] = entry;
  const identity = toMatchstickPoolIdentity(entry);
  const { moveLimit } = identity.conditions;
  return {
    problem: createMatchstickProblem(identity),
    identity,
    workload: { moveLimit, calculationCount },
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
