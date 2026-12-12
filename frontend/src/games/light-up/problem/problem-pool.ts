import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import {
  assertLightUpProblem,
  LIGHT_UP_GENERATOR_VERSION,
  type LightUpBoardSize,
  type LightUpClueRemovalCheck,
  type LightUpGenerationConditions,
  type LightUpIdentifiedProblem,
  type LightUpProblem,
  type LightUpProblemIdentity,
  type LightUpSolveWorkload,
} from "@/games/light-up/problem/problem";
import problemPoolJson from "@/games/light-up/problem/problem-pool.json";
import {
  formatLightUpBoard,
  type LightUpBoard,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

const rowSeparator = "/";

/** 問題集で使う、数字を外してよいかの確かめ方の1文字表記。 */
const clueRemovalCheckByCode = {
  r: "reading",
  u: "uniqueness",
  s: "single-lookahead",
} as const satisfies Record<string, LightUpClueRemovalCheck>;

export type LightUpClueRemovalCode = keyof typeof clueRemovalCheckByCode;

const codeByClueRemovalCheck = Object.fromEntries(
  Object.entries(clueRemovalCheckByCode).map(([code, check]) => [check, code]),
) as Record<LightUpClueRemovalCheck, LightUpClueRemovalCode>;

const percent = 100;

/**
 * 問題集の1問。生成条件と候補番号は identity を作るためのもので、盤面は生成し直さずに遊ぶために持つ。
 * - `candidateNumber`: レベル × 1,000,000 + そのレベルの流れの中の番号。identity の seed にする。
 * - `blackDensityPercent` / `clueKeepPercent`: 黒いマスの密度・数字を残す目安を百分率で。
 * - `encodedBoard`: 盤面の記法（`parseLightUpBoard`）の行を `/` でつないだ文字列。一辺は行の数。
 * - `basicRoundCount` / `singleLookaheadStallCount` / `chainStallCount`: 生成時の分析結果（`LightUpSolveWorkload`）。
 */
export type LightUpProblemPoolEntry = readonly [
  candidateNumber: number,
  blackDensityPercent: number,
  pointSymmetric: 0 | 1,
  clueRemovalCode: LightUpClueRemovalCode,
  clueKeepPercent: number,
  encodedBoard: string,
  basicRoundCount: number,
  singleLookaheadStallCount: number,
  chainStallCount: number,
];

export type LightUpPooledProblem = LightUpIdentifiedProblem & {
  workload: LightUpSolveWorkload;
};

export type LightUpProblemPool = {
  generatorVersion: typeof LIGHT_UP_GENERATOR_VERSION;
  levels: Record<LightUpDifficulty, readonly LightUpProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as LightUpProblemPool;

export function encodeLightUpPoolBoard(board: LightUpBoard): string {
  return formatLightUpBoard(board).join(rowSeparator);
}

export function decodeLightUpPoolProblem(encodedBoard: string): LightUpProblem {
  const problem = {
    board: parseLightUpBoard(encodedBoard.split(rowSeparator)),
  };
  assertLightUpProblem(problem);
  return problem;
}

/** 盤面を作り直さずに一辺を求める。行の数が一辺。 */
function getEncodedBoardSize(encodedBoard: string): number {
  return encodedBoard.split(rowSeparator).length;
}

export function toLightUpPoolEntry(
  { seed, conditions }: LightUpProblemIdentity,
  board: LightUpBoard,
  {
    basicRoundCount,
    singleLookaheadStallCount,
    chainStallCount,
  }: LightUpSolveWorkload,
): LightUpProblemPoolEntry {
  return [
    Number(seed),
    Math.round(conditions.blackDensity * percent),
    conditions.pointSymmetric ? 1 : 0,
    codeByClueRemovalCheck[conditions.clueRemovalCheck],
    Math.round(conditions.clueKeepRatio * percent),
    encodeLightUpPoolBoard(board),
    basicRoundCount,
    singleLookaheadStallCount,
    chainStallCount,
  ];
}

/** 白いマスの数は盤面から数え、読みの量は生成時の分析結果を読む。 */
function toLightUpPoolWorkload(
  problem: LightUpProblem,
  [
    ,
    ,
    ,
    ,
    ,
    ,
    basicRoundCount,
    singleLookaheadStallCount,
    chainStallCount,
  ]: LightUpProblemPoolEntry,
): LightUpSolveWorkload {
  return {
    whiteCellCount: problem.board.squares.filter(
      (square) => square.kind === "white",
    ).length,
    basicRoundCount,
    singleLookaheadStallCount,
    chainStallCount,
  };
}

export function toLightUpPoolIdentity([
  candidateNumber,
  blackDensityPercent,
  pointSymmetric,
  clueRemovalCode,
  clueKeepPercent,
  encodedBoard,
]: LightUpProblemPoolEntry): LightUpProblemIdentity {
  return {
    generatorVersion: LIGHT_UP_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      size: getEncodedBoardSize(encodedBoard) as LightUpBoardSize,
      blackDensity: (blackDensityPercent /
        percent) as LightUpGenerationConditions["blackDensity"],
      pointSymmetric: pointSymmetric === 1,
      clueRemovalCheck: clueRemovalCheckByCode[clueRemovalCode],
      clueKeepRatio: (clueKeepPercent /
        percent) as LightUpGenerationConditions["clueKeepRatio"],
    },
  };
}

export function toLightUpPooledProblem(
  entry: LightUpProblemPoolEntry,
): LightUpPooledProblem {
  const problem = decodeLightUpPoolProblem(entry[5]);
  return {
    problem,
    identity: toLightUpPoolIdentity(entry),
    workload: toLightUpPoolWorkload(problem, entry),
  };
}

export function listLightUpPoolEntries(
  difficulty: LightUpDifficulty,
): readonly LightUpProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toLightUpPoolIdentity,
);

/** 問題 ID を、問題集の並び順で返す。 */
export function listLightUpPoolProblemIds(
  difficulty: LightUpDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

/** 問題集に無い ID・別の難易度の ID には `null` を返す。 */
export function findLightUpPoolEntryByProblemId(
  difficulty: LightUpDifficulty,
  problemId: string,
): LightUpProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, LightUpProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, LightUpProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [String(entry[0]), entry]),
  );
  return entriesBySeed;
}

export function findLightUpPoolEntry(
  identity: LightUpProblemIdentity,
): LightUpProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  if (!entry) {
    return null;
  }
  const { conditions } = toLightUpPoolIdentity(entry);
  const matches = (
    Object.keys(conditions) as (keyof LightUpGenerationConditions)[]
  ).every((key) => conditions[key] === identity.conditions[key]);
  return matches ? entry : null;
}

/** 始めたときの盤面を見れば分かる、問題の特徴。 */
export type LightUpProblemFeatures = {
  size: number;
  clueCount: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法の文字を数える。 */
export function readLightUpEncodedBoardFeatures(
  encodedBoard: string,
): LightUpProblemFeatures {
  return {
    size: getEncodedBoardSize(encodedBoard),
    clueCount: Array.from(encodedBoard).filter((notation) =>
      /[0-4]/.test(notation),
    ).length,
  };
}

export function findLightUpPoolProblemFeatures(
  difficulty: LightUpDifficulty,
  problemId: string,
): LightUpProblemFeatures | null {
  const entry = findLightUpPoolEntryByProblemId(difficulty, problemId);
  return entry ? readLightUpEncodedBoardFeatures(entry[5]) : null;
}

export const lightUpProblemFeatureAxes = [
  {
    id: "clue-count",
    getValue({ clueCount }) {
      return createCountFeatureValue(clueCount);
    },
  },
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<LightUpProblemFeatures>[];

export type LightUpProblemFeatureAxisId =
  (typeof lightUpProblemFeatureAxes)[number]["id"];
