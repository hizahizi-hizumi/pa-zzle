import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import {
  assertNumberSnakeProblem,
  NUMBER_SNAKE_GENERATOR_VERSION,
  type NumberSnakeBoardSize,
  type NumberSnakeGenerationConditions,
  type NumberSnakeIdentifiedProblem,
  type NumberSnakeProblem,
  type NumberSnakeProblemIdentity,
  type NumberSnakeSolveWorkload,
} from "@/games/number-snake/problem/problem";
import problemPoolJson from "@/games/number-snake/problem/problem-pool.json";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

/**
 * 問題集の1問。
 * - `candidateNumber`: 候補番号。identity の seed にする。
 * - `conditionIndex`: レベルごとの生成条件（`generationConditionsByDifficulty`）の番号。
 * - `encodedPath`: 答えの道。1のマス（行×一辺＋列の2桁）に、次の数字のマスへの向き（`a` が上で、時計回りに `h` が左上）を並べ、
 *   最初から見せる数字へ着く向きを大文字にする。1は必ず見せる。
 * - 残りは解くときの量（`NumberSnakeSolveWorkload`）。
 */
export type NumberSnakeProblemPoolEntry = readonly [
  candidateNumber: number,
  conditionIndex: number,
  encodedPath: string,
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

type HidingConditions = Omit<NumberSnakeGenerationConditions, "size">;

function combineHidingConditions(
  keepRatios: readonly HidingConditions["keepRatio"][],
  hiddenRunLimits: readonly HidingConditions["hiddenRunLimit"][],
): HidingConditions[] {
  return keepRatios.flatMap((keepRatio) =>
    hiddenRunLimits.map((hiddenRunLimit) => ({ keepRatio, hiddenRunLimit })),
  );
}

const generationConditionsByDifficulty: Readonly<
  Record<NumberSnakeDifficulty, readonly HidingConditions[]>
> = {
  "1": combineHidingConditions([0.65, 0.6, 0.55, 0.5], [2, 3]),
  "2": combineHidingConditions([0.6, 0.55, 0.5, 0.45], [3, 5, null]),
  "3": combineHidingConditions([0.5, 0.45, 0.4, 0.35], [4, 6, null]),
  "4": combineHidingConditions([0.45, 0.4, 0.35, 0], [5, 8, null]),
  "5": combineHidingConditions([0.4, 0.35, 0], [5, 8, null]),
};

const encodedStartLength = 2;

const stepByDirection: Readonly<
  Record<string, { rowOffset: number; columnOffset: number }>
> = {
  a: { rowOffset: -1, columnOffset: 0 },
  b: { rowOffset: -1, columnOffset: 1 },
  c: { rowOffset: 0, columnOffset: 1 },
  d: { rowOffset: 1, columnOffset: 1 },
  e: { rowOffset: 1, columnOffset: 0 },
  f: { rowOffset: 1, columnOffset: -1 },
  g: { rowOffset: 0, columnOffset: -1 },
  h: { rowOffset: -1, columnOffset: -1 },
};

type EncodedStep = { direction: string; shown: boolean };

function readEncodedSteps(encodedPath: string): EncodedStep[] {
  return Array.from(
    encodedPath.slice(encodedStartLength),
    function readStep(notation) {
      const direction = notation.toLowerCase();
      return { direction, shown: notation !== direction };
    },
  );
}

function getEncodedBoardSize(steps: readonly EncodedStep[]): number {
  return Math.sqrt(steps.length + 1);
}

export function decodeNumberSnakePoolProblem(
  encodedPath: string,
): NumberSnakeProblem {
  const steps = readEncodedSteps(encodedPath);
  const size = getEncodedBoardSize(steps);
  const start = Number(encodedPath.slice(0, encodedStartLength));
  const givens: (number | null)[] = Array(steps.length + 1).fill(null);
  const visited = new Set([start]);
  givens[start] = 1;

  let row = Math.floor(start / size);
  let column = start % size;
  steps.forEach(function followStep({ direction, shown }, index) {
    const step = stepByDirection[direction];
    if (!step) {
      throw new RangeError(`Unknown Number Snake path direction: ${direction}`);
    }
    row += step.rowOffset;
    column += step.columnOffset;
    const cellIndex = row * size + column;
    const inside = row >= 0 && row < size && column >= 0 && column < size;
    if (!inside || visited.has(cellIndex)) {
      throw new RangeError("Number Snake path must visit every cell once");
    }
    visited.add(cellIndex);
    if (shown) {
      givens[cellIndex] = index + 2;
    }
  });

  const problem = { board: { size, givens } };
  assertNumberSnakeProblem(problem);
  return problem;
}

export function toNumberSnakePoolIdentity(
  [candidateNumber, conditionIndex, encodedPath]: NumberSnakeProblemPoolEntry,
  difficulty: NumberSnakeDifficulty,
): NumberSnakeProblemIdentity {
  const hidingConditions =
    generationConditionsByDifficulty[difficulty][conditionIndex];
  if (!hidingConditions) {
    throw new RangeError(
      `Unknown Number Snake generation condition: ${conditionIndex}`,
    );
  }
  return {
    generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      size: getEncodedBoardSize(
        readEncodedSteps(encodedPath),
      ) as NumberSnakeBoardSize,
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
  const problem = decodeNumberSnakePoolProblem(encodedPath);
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

export type NumberSnakeProblemFeatures = {
  size: number;
  givenCount: number;
  /** 続けて見えない数字の、いちばん長い並びの個数。 */
  longestHiddenRunLength: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、道の表記から数える。 */
export function readNumberSnakeEncodedPathFeatures(
  encodedPath: string,
): NumberSnakeProblemFeatures {
  const steps = readEncodedSteps(encodedPath);
  let hiddenRunLength = 0;
  let longestHiddenRunLength = 0;
  for (const { shown } of steps) {
    hiddenRunLength = shown ? 0 : hiddenRunLength + 1;
    longestHiddenRunLength = Math.max(longestHiddenRunLength, hiddenRunLength);
  }
  return {
    size: getEncodedBoardSize(steps),
    givenCount: 1 + steps.filter(({ shown }) => shown).length,
    longestHiddenRunLength,
  };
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
