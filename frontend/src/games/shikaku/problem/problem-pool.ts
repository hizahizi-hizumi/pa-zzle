import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import {
  assertShikakuProblem,
  SHIKAKU_GENERATOR_VERSION,
  type ShikakuAreaProfile,
  type ShikakuGenerationConditions,
  type ShikakuIdentifiedProblem,
  type ShikakuProblem,
  type ShikakuProblemIdentity,
  type ShikakuSolveWorkload,
} from "@/games/shikaku/problem/problem";
import problemPoolJson from "@/games/shikaku/problem/problem-pool.json";
import {
  formatShikakuBoard,
  parseShikakuBoard,
  type ShikakuBoard,
} from "@/games/shikaku/puzzle/board";

const rowSeparator = "/";

const areaProfileByCode = {
  s: "small",
  m: "medium",
  l: "large",
  x: "extra-large",
} as const satisfies Record<string, ShikakuAreaProfile>;

export type ShikakuAreaProfileCode = keyof typeof areaProfileByCode;

const codeByAreaProfile = Object.fromEntries(
  Object.entries(areaProfileByCode).map(([code, profile]) => [profile, code]),
) as Record<ShikakuAreaProfile, ShikakuAreaProfileCode>;

/**
 * 問題集の1問。生成条件と候補番号は identity を作るためのもので、盤面は生成し直さずに遊ぶために持つ。
 * 答えは1つで、使う処理が無いので持たない。
 * - `candidateNumber`: レベル × 1,000,000 + そのレベルの候補の番号（盤の大きさを1つおきに替えて数える）。identity の seed にする。
 * - `encodedBoard`: 盤面の記法（`parseShikakuBoard`）の行を `/` でつないだ文字列。
 * - `basicReadingCount`・`oneAheadCount`・`deepLookaheadCount`: 生成時の分析結果（`ShikakuSolveWorkload`）。
 */
export type ShikakuProblemPoolEntry = readonly [
  candidateNumber: number,
  areaProfileCode: ShikakuAreaProfileCode,
  encodedBoard: string,
  basicReadingCount: number,
  oneAheadCount: number,
  deepLookaheadCount: number,
];

export type ShikakuPooledProblem = ShikakuIdentifiedProblem & {
  workload: ShikakuSolveWorkload;
};

export type ShikakuProblemPool = {
  generatorVersion: typeof SHIKAKU_GENERATOR_VERSION;
  levels: Record<ShikakuDifficulty, readonly ShikakuProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as ShikakuProblemPool;

export function encodeShikakuPoolBoard(board: ShikakuBoard): string {
  return formatShikakuBoard(board).join(rowSeparator);
}

export function decodeShikakuPoolProblem(encodedBoard: string): ShikakuProblem {
  const problem = {
    board: parseShikakuBoard(encodedBoard.split(rowSeparator)),
  };
  assertShikakuProblem(problem);
  return problem;
}

export type ShikakuProblemFeatures = {
  rows: number;
  columns: number;
  clueCount: number;
  clueKindCount: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法の文字を数える。 */
function readShikakuEncodedBoardFeatures(
  encodedBoard: string,
): ShikakuProblemFeatures {
  const rows = encodedBoard.split(rowSeparator);
  const clueNotations = encodedBoard.match(/[1-9a-z]/g) ?? [];
  return {
    rows: rows.length,
    columns: rows[0]?.length ?? 0,
    clueCount: clueNotations.length,
    clueKindCount: new Set(clueNotations).size,
  };
}

export function toShikakuPoolIdentity([
  candidateNumber,
  areaProfileCode,
  encodedBoard,
]: ShikakuProblemPoolEntry): ShikakuProblemIdentity {
  const { rows, columns } = readShikakuEncodedBoardFeatures(encodedBoard);
  return {
    generatorVersion: SHIKAKU_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      rows,
      columns,
      areaProfile: areaProfileByCode[areaProfileCode],
    },
  };
}

export function toShikakuPoolEntry(
  { seed, conditions }: ShikakuProblemIdentity,
  board: ShikakuBoard,
  {
    basicReadingCount,
    oneAheadCount,
    deepLookaheadCount,
  }: ShikakuSolveWorkload,
): ShikakuProblemPoolEntry {
  return [
    Number(seed),
    codeByAreaProfile[conditions.areaProfile],
    encodeShikakuPoolBoard(board),
    basicReadingCount,
    oneAheadCount,
    deepLookaheadCount,
  ];
}

export function toShikakuPooledProblem(
  entry: ShikakuProblemPoolEntry,
): ShikakuPooledProblem {
  const [
    ,
    ,
    encodedBoard,
    basicReadingCount,
    oneAheadCount,
    deepLookaheadCount,
  ] = entry;
  const problem = decodeShikakuPoolProblem(encodedBoard);
  return {
    problem,
    identity: toShikakuPoolIdentity(entry),
    workload: {
      clueCount: problem.board.clues.filter((clue) => clue !== null).length,
      basicReadingCount,
      oneAheadCount,
      deepLookaheadCount,
    },
  };
}

export function listShikakuPoolEntries(
  difficulty: ShikakuDifficulty,
): readonly ShikakuProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toShikakuPoolIdentity,
);

export function listShikakuPoolProblemIds(
  difficulty: ShikakuDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findShikakuPoolEntryByProblemId(
  difficulty: ShikakuDifficulty,
  problemId: string,
): ShikakuProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, ShikakuProblemPoolEntry> | null = null;

function getEntriesBySeed(): ReadonlyMap<string, ShikakuProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [String(entry[0]), entry]),
  );
  return entriesBySeed;
}

export function findShikakuPoolEntry(
  identity: ShikakuProblemIdentity,
): ShikakuProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  if (!entry) {
    return null;
  }
  const { conditions } = toShikakuPoolIdentity(entry);
  const matches = (
    Object.keys(conditions) as (keyof ShikakuGenerationConditions)[]
  ).every((key) => conditions[key] === identity.conditions[key]);
  return matches ? entry : null;
}

export function findShikakuPoolProblemFeatures(
  difficulty: ShikakuDifficulty,
  problemId: string,
): ShikakuProblemFeatures | null {
  const entry = findShikakuPoolEntryByProblemId(difficulty, problemId);
  return entry ? readShikakuEncodedBoardFeatures(entry[2]) : null;
}

export const shikakuProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ rows, columns }) {
      return createBoardSizeFeatureValue(rows, columns);
    },
  },
  {
    id: "clue-count",
    getValue({ clueCount }) {
      return createCountFeatureValue(clueCount);
    },
  },
  {
    id: "clue-kind-count",
    getValue({ clueKindCount }) {
      return createCountFeatureValue(clueKindCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<ShikakuProblemFeatures>[];

export type ShikakuProblemFeatureAxisId =
  (typeof shikakuProblemFeatureAxes)[number]["id"];

export const _private = { readShikakuEncodedBoardFeatures };
