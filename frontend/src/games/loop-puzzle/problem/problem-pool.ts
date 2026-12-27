import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import {
  assertLoopPuzzleProblem,
  LOOP_PUZZLE_GENERATOR_VERSION,
  type LoopPuzzleClueRemovalCheck,
  type LoopPuzzleGenerationConditions,
  type LoopPuzzleIdentifiedProblem,
  type LoopPuzzleProblem,
  type LoopPuzzleProblemIdentity,
  type LoopPuzzleSolveWorkload,
} from "@/games/loop-puzzle/problem/problem";
import problemPoolJson from "@/games/loop-puzzle/problem/problem-pool.json";
import {
  formatLoopPuzzleBoard,
  type LoopPuzzleBoard,
  parseLoopPuzzleBoard,
} from "@/games/loop-puzzle/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

const clueRemovalCheckByCode = {
  d: "clue-and-dot",
  r: "clue-dot-and-loop",
  c: "corner",
  l: "loop",
  "2": "two-steps",
  "4": "four-steps",
} as const satisfies Record<string, LoopPuzzleClueRemovalCheck>;

type LoopPuzzleClueRemovalCode = `${keyof typeof clueRemovalCheckByCode}`;

const codeByClueRemovalCheck = Object.fromEntries(
  Object.entries(clueRemovalCheckByCode).map(([code, check]) => [check, code]),
) as Record<LoopPuzzleClueRemovalCheck, LoopPuzzleClueRemovalCode>;

const percent = 100;

/**
 * 問題集の1問。生成条件と候補番号は identity を作るためのもので、盤面は生成し直さずに遊ぶために持つ。
 * - `candidateNumber`: レベル × 1,000,000 + そのレベルの流れの中の番号。identity の seed にする。
 * - `enclosedPercent` / `cluePercent`: 囲むマスの割合・数字を残す割合の目安を百分率で。
 * - `encodedClues`: 盤面の記法（`parseLoopPuzzleBoard`）の行を、区切らずに上からつないだ文字列。
 * - `lineCount` / `basicStallCount` / `lookaheadStallCount`: 生成時の分析結果（`LoopPuzzleSolveWorkload`）。
 */
export type LoopPuzzleProblemPoolEntry = readonly [
  candidateNumber: number,
  enclosedPercent: number,
  clueRemovalCode: LoopPuzzleClueRemovalCode,
  cluePercent: number,
  columns: number,
  encodedClues: string,
  lineCount: number,
  basicStallCount: number,
  lookaheadStallCount: number,
];

export type LoopPuzzlePooledProblem = LoopPuzzleIdentifiedProblem & {
  workload: LoopPuzzleSolveWorkload;
};

export type LoopPuzzleProblemPool = {
  generatorVersion: typeof LOOP_PUZZLE_GENERATOR_VERSION;
  levels: Record<LoopPuzzleDifficulty, readonly LoopPuzzleProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as LoopPuzzleProblemPool;

function decodeProblem(
  columns: number,
  encodedClues: string,
): LoopPuzzleProblem {
  const rowCount = Math.ceil(encodedClues.length / columns);
  const problem = {
    board: parseLoopPuzzleBoard(
      Array.from({ length: rowCount }, (_, row) =>
        encodedClues.slice(row * columns, (row + 1) * columns),
      ),
    ),
  };
  assertLoopPuzzleProblem(problem);
  return problem;
}

export function toLoopPuzzlePoolEntry(
  { seed, conditions }: LoopPuzzleProblemIdentity,
  board: LoopPuzzleBoard,
  { lineCount, basicStallCount, lookaheadStallCount }: LoopPuzzleSolveWorkload,
): LoopPuzzleProblemPoolEntry {
  return [
    Number(seed),
    Math.round(conditions.enclosedRatio * percent),
    codeByClueRemovalCheck[conditions.clueRemovalCheck],
    Math.round(conditions.clueRatio * percent),
    board.columns,
    formatLoopPuzzleBoard(board).join(""),
    lineCount,
    basicStallCount,
    lookaheadStallCount,
  ];
}

export function toLoopPuzzlePoolIdentity([
  candidateNumber,
  enclosedPercent,
  clueRemovalCode,
  cluePercent,
  columns,
  encodedClues,
]: LoopPuzzleProblemPoolEntry): LoopPuzzleProblemIdentity {
  return {
    generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      columns,
      rows: encodedClues.length / columns,
      enclosedRatio: (enclosedPercent /
        percent) as LoopPuzzleGenerationConditions["enclosedRatio"],
      clueRemovalCheck: clueRemovalCheckByCode[clueRemovalCode],
      clueRatio: (cluePercent /
        percent) as LoopPuzzleGenerationConditions["clueRatio"],
    },
  };
}

export function toLoopPuzzlePooledProblem(
  entry: LoopPuzzleProblemPoolEntry,
): LoopPuzzlePooledProblem {
  const [
    ,
    ,
    ,
    ,
    columns,
    encodedClues,
    lineCount,
    basicStallCount,
    lookaheadStallCount,
  ] = entry;
  return {
    problem: decodeProblem(columns, encodedClues),
    identity: toLoopPuzzlePoolIdentity(entry),
    workload: { lineCount, basicStallCount, lookaheadStallCount },
  };
}

export function listLoopPuzzlePoolEntries(
  difficulty: LoopPuzzleDifficulty,
): readonly LoopPuzzleProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toLoopPuzzlePoolIdentity,
);

export function listLoopPuzzlePoolProblemIds(
  difficulty: LoopPuzzleDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findLoopPuzzlePoolEntryByProblemId(
  difficulty: LoopPuzzleDifficulty,
  problemId: string,
): LoopPuzzleProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, LoopPuzzleProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, LoopPuzzleProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [String(entry[0]), entry]),
  );
  return entriesBySeed;
}

export function findLoopPuzzlePoolEntry(
  identity: LoopPuzzleProblemIdentity,
): LoopPuzzleProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  if (!entry) {
    return null;
  }
  const { conditions } = toLoopPuzzlePoolIdentity(entry);
  const matches = (
    Object.keys(conditions) as (keyof LoopPuzzleGenerationConditions)[]
  ).every((key) => conditions[key] === identity.conditions[key]);
  return matches ? entry : null;
}

export type LoopPuzzleProblemFeatures = {
  columns: number;
  rows: number;
  threeCount: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法の文字を数える。 */
export function readLoopPuzzleEncodedCluesFeatures(
  columns: number,
  encodedClues: string,
): LoopPuzzleProblemFeatures {
  return {
    columns,
    rows: encodedClues.length / columns,
    threeCount: Array.from(encodedClues).filter((notation) => notation === "3")
      .length,
  };
}

export function findLoopPuzzlePoolProblemFeatures(
  difficulty: LoopPuzzleDifficulty,
  problemId: string,
): LoopPuzzleProblemFeatures | null {
  const entry = findLoopPuzzlePoolEntryByProblemId(difficulty, problemId);
  if (!entry) {
    return null;
  }
  const [, , , , columns, encodedClues] = entry;
  return readLoopPuzzleEncodedCluesFeatures(columns, encodedClues);
}

export const loopPuzzleProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ rows, columns }) {
      return createBoardSizeFeatureValue(rows, columns);
    },
  },
  {
    id: "three-count",
    getValue({ threeCount }) {
      return createCountFeatureValue(threeCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<LoopPuzzleProblemFeatures>[];

export type LoopPuzzleProblemFeatureAxisId =
  (typeof loopPuzzleProblemFeatureAxes)[number]["id"];
