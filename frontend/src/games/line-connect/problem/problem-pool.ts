import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import {
  assertLineConnectProblem,
  LINE_CONNECT_GENERATOR_VERSION,
  type LineConnectIdentifiedProblem,
  type LineConnectProblem,
  type LineConnectProblemIdentity,
  type LineConnectSolveWorkload,
} from "@/games/line-connect/problem/problem";
import problemPoolJson from "@/games/line-connect/problem/problem-pool.json";
import {
  countLineConnectCells,
  formatLineConnectBoard,
  getLineConnectCellPosition,
  type LineConnectBoard,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

const rowSeparator = "/";

/** `encodedBoard` は、盤面の記法（`parseLineConnectBoard`）の行を `/` でつないだ文字列。 */
export type LineConnectProblemPoolEntry = readonly [
  seed: string,
  encodedBoard: string,
  readingDepthLimit: number,
  deepeningStepCount: number,
  readingCount: number,
  lookaheadCount: number,
];

export type LineConnectPooledProblem = LineConnectIdentifiedProblem & {
  workload: LineConnectSolveWorkload;
};

export type LineConnectProblemPool = {
  generatorVersion: typeof LINE_CONNECT_GENERATOR_VERSION;
  levels: Record<LineConnectDifficulty, readonly LineConnectProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as LineConnectProblemPool;

export function encodeLineConnectPoolBoard(board: LineConnectBoard): string {
  return formatLineConnectBoard(board).join(rowSeparator);
}

function decodeBoard(encodedBoard: string): LineConnectBoard {
  return parseLineConnectBoard(encodedBoard.split(rowSeparator));
}

export function toLineConnectPoolEntry(
  { problem, identity }: LineConnectIdentifiedProblem,
  { readingCount, lookaheadCount }: LineConnectSolveWorkload,
): LineConnectProblemPoolEntry {
  return [
    identity.seed,
    encodeLineConnectPoolBoard(problem.board),
    identity.conditions.readingDepthLimit,
    identity.conditions.deepeningStepCount,
    readingCount,
    lookaheadCount,
  ];
}

function toLineConnectPoolIdentity([
  seed,
  encodedBoard,
  readingDepthLimit,
  deepeningStepCount,
]: LineConnectProblemPoolEntry): LineConnectProblemIdentity {
  const { width, height, pairs } = decodeBoard(encodedBoard);
  return {
    generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
    seed,
    conditions: {
      width,
      height,
      lineCount: pairs.length,
      readingDepthLimit,
      deepeningStepCount,
    },
  };
}

export function toLineConnectPooledProblem(
  entry: LineConnectProblemPoolEntry,
): LineConnectPooledProblem {
  const [, encodedBoard, , , readingCount, lookaheadCount] = entry;
  const problem: LineConnectProblem = { board: decodeBoard(encodedBoard) };
  assertLineConnectProblem(problem);
  return {
    problem,
    identity: toLineConnectPoolIdentity(entry),
    workload: {
      cellCount: countLineConnectCells(problem.board),
      lineCount: problem.board.pairs.length,
      readingCount,
      lookaheadCount,
    },
  };
}

export function listLineConnectPoolEntries(
  difficulty: LineConnectDifficulty,
): readonly LineConnectProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toLineConnectPoolIdentity,
);

export function listLineConnectPoolProblemIds(
  difficulty: LineConnectDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findLineConnectPoolEntryByProblemId(
  difficulty: LineConnectDifficulty,
  problemId: string,
): LineConnectProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export function findLineConnectPoolEntry(
  identity: LineConnectProblemIdentity,
): LineConnectProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = Object.values(problemPool.levels)
    .flat()
    .find(([seed]) => seed === identity.seed);
  if (entry === undefined) {
    return null;
  }
  const { conditions } = toLineConnectPoolIdentity(entry);
  const conditionKeys = Object.keys(conditions) as (keyof typeof conditions)[];
  return conditionKeys.every(
    (key) => conditions[key] === identity.conditions[key],
  )
    ? entry
    : null;
}

export type LineConnectProblemFeatures = {
  rows: number;
  columns: number;
  lineCount: number;
  /** 盤面の四隅のマスにある丸の数。 */
  cornerTerminalCount: number;
};

export function getLineConnectProblemFeatures(
  board: LineConnectBoard,
): LineConnectProblemFeatures {
  const { width, height, pairs } = board;
  return {
    rows: height,
    columns: width,
    lineCount: pairs.length,
    cornerTerminalCount: pairs.flat().filter(function isCorner(cell) {
      const { row, column } = getLineConnectCellPosition(board, cell);
      return (
        (row === 0 || row === height - 1) &&
        (column === 0 || column === width - 1)
      );
    }).length,
  };
}

export function findLineConnectPoolProblemFeatures(
  difficulty: LineConnectDifficulty,
  problemId: string,
): LineConnectProblemFeatures | null {
  const entry = findLineConnectPoolEntryByProblemId(difficulty, problemId);
  return entry ? getLineConnectProblemFeatures(decodeBoard(entry[1])) : null;
}

export const lineConnectProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ rows, columns }) {
      return createBoardSizeFeatureValue(rows, columns);
    },
  },
  {
    id: "line-count",
    getValue({ lineCount }) {
      return createCountFeatureValue(lineCount);
    },
  },
  {
    id: "corner-terminal-count",
    getValue({ cornerTerminalCount }) {
      return createCountFeatureValue(cornerTerminalCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<LineConnectProblemFeatures>[];

export type LineConnectProblemFeatureAxisId =
  (typeof lineConnectProblemFeatureAxes)[number]["id"];
