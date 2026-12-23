import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import {
  assertShikakuProblem,
  createShikakuSolveWorkload,
  SHIKAKU_GENERATOR_VERSION,
  type ShikakuAreaProfile,
  type ShikakuGenerationConditions,
  type ShikakuIdentifiedProblem,
  type ShikakuProblem,
  type ShikakuProblemIdentity,
  type ShikakuSolveWorkload,
} from "@/games/shikaku/problem/problem";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

const rowSeparator = "/";

const areaProfileByCode = {
  s: "small",
  m: "medium",
  l: "large",
  x: "extra-large",
} as const satisfies Record<string, ShikakuAreaProfile>;

export type ShikakuAreaProfileCode = keyof typeof areaProfileByCode;

/** `encodedBoard` は、盤面の記法（`parseShikakuBoard`）の行を `/` でつないだ文字列。 */
export type ShikakuProblemPoolEntry = readonly [
  candidateNumber: number,
  areaProfileCode: ShikakuAreaProfileCode,
  encodedBoard: string,
];

export type ShikakuPooledProblem = ShikakuIdentifiedProblem & {
  workload: ShikakuSolveWorkload;
};

const poolLevels: Readonly<
  Record<ShikakuDifficulty, readonly ShikakuProblemPoolEntry[]>
> = {
  "1": [
    [1005101, "m", "6....../..3..8./......./.3...../..6.a3./....4.3/.3....."],
  ],
  "2": [
    [
      2000187,
      "l",
      "....8.../......8./......../6.4.8.../...84.../.....4.8/6......./........",
    ],
  ],
  "3": [
    [
      3001035,
      "l",
      "..4.....6/98..4..../........./...8..8../.......8./......6../..44...../....c..../.........",
    ],
  ],
  "4": [
    [
      4000393,
      "l",
      "4....8..../........../..6......./8.....4.c./...f....../.........9/.4......../....4.4.../6........./.....a.6..",
    ],
  ],
  "5": [
    [
      5006722,
      "l",
      ".....6...4/.844....../......a.../........6./.......8../........../8....c..../.......4.a/...6....../.6...4....",
    ],
  ],
};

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
export function readShikakuEncodedBoardFeatures(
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

export function toShikakuPooledProblem(
  entry: ShikakuProblemPoolEntry,
): ShikakuPooledProblem {
  const problem = decodeShikakuPoolProblem(entry[2]);
  return {
    problem,
    identity: toShikakuPoolIdentity(entry),
    workload: createShikakuSolveWorkload(problem),
  };
}

export function listShikakuPoolEntries(
  difficulty: ShikakuDifficulty,
): readonly ShikakuProblemPoolEntry[] {
  return poolLevels[difficulty];
}

const poolIndex = createProblemPoolIndex(poolLevels, toShikakuPoolIdentity);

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

export function findShikakuPoolEntry(
  identity: ShikakuProblemIdentity,
): ShikakuProblemPoolEntry | null {
  const entry = Object.values(poolLevels)
    .flat()
    .find(([candidateNumber]) => String(candidateNumber) === identity.seed);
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
