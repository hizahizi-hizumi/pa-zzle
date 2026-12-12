import { difficultyLevels } from "@/games/difficulty";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  assertNurikabeProblem,
  getNurikabeSolveWorkload,
  NURIKABE_GENERATOR_VERSION,
  type NurikabeIdentifiedProblem,
  type NurikabeProblem,
  type NurikabeProblemIdentity,
  type NurikabeReadingWorkload,
  type NurikabeSolveWorkload,
} from "@/games/nurikabe/problem/problem";
import problemPoolJson from "@/games/nurikabe/problem/problem-pool.json";
import {
  formatNurikabeClueRows,
  parseNurikabeClueRows,
} from "@/games/nurikabe/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

/**
 * 問題集の1問。盤の行を上からつないだ文字列で持ち、数字の無いマスは `.`、数字は36進1文字。
 * 答えはどの問題も1つで、クリアは決まりで判定するので持たない。
 * `roundCount` / `hardRoundCount` は生成時に読むモデルで解いた読みの量（`NurikabeReadingWorkload`）。遊ぶときに解き直さないために持つ。
 */
export type NurikabeProblemPoolEntry = readonly [
  width: number,
  height: number,
  board: string,
  roundCount: number,
  hardRoundCount: number,
];

export type NurikabeProblemPool = {
  generatorVersion: typeof NURIKABE_GENERATOR_VERSION;
  levels: Record<NurikabeDifficulty, readonly NurikabeProblemPoolEntry[]>;
};

export type NurikabePooledProblem = NurikabeIdentifiedProblem & {
  workload: NurikabeSolveWorkload;
};

const problemPool = problemPoolJson as unknown as NurikabeProblemPool;

function splitRows([width, height, board]: NurikabeProblemPoolEntry): string[] {
  return Array.from({ length: height }, (_, row) =>
    board.slice(row * width, (row + 1) * width),
  );
}

export function encodeNurikabePoolEntry(
  problem: NurikabeProblem,
  { roundCount, hardRoundCount }: NurikabeReadingWorkload,
): NurikabeProblemPoolEntry {
  return [
    problem.width,
    problem.height,
    formatNurikabeClueRows(problem).join(""),
    roundCount,
    hardRoundCount,
  ];
}

export function toNurikabePoolIdentity([
  width,
  height,
  board,
]: NurikabeProblemPoolEntry): NurikabeProblemIdentity {
  return {
    generatorVersion: NURIKABE_GENERATOR_VERSION,
    seed: board,
    conditions: { width, height },
  };
}

export function toNurikabePooledProblem(
  entry: NurikabeProblemPoolEntry,
): NurikabePooledProblem {
  const [, , , roundCount, hardRoundCount] = entry;
  const problem = parseNurikabeClueRows(splitRows(entry));
  assertNurikabeProblem(problem);
  return {
    problem,
    identity: toNurikabePoolIdentity(entry),
    workload: getNurikabeSolveWorkload(problem, { roundCount, hardRoundCount }),
  };
}

export function listNurikabePoolEntries(
  difficulty: NurikabeDifficulty,
): readonly NurikabeProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toNurikabePoolIdentity,
);

/** 問題 ID を、問題集の並び順で返す。 */
export function listNurikabePoolProblemIds(
  difficulty: NurikabeDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

/** 問題集に無い ID・別の難易度の ID には `null` を返す。 */
export function findNurikabePoolEntryByProblemId(
  difficulty: NurikabeDifficulty,
  problemId: string,
): NurikabeProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, NurikabeProblemPoolEntry> | undefined;

/** 生成器の版が今と違う identity と、問題集に無い identity には `null` を返す。 */
export function findNurikabePoolEntry(
  identity: NurikabeProblemIdentity,
): NurikabeProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  entriesBySeed ??= new Map(
    difficultyLevels.flatMap(({ id }) =>
      problemPool.levels[id].map((entry) => [entry[2], entry] as const),
    ),
  );
  const entry = entriesBySeed.get(identity.seed);
  return entry &&
    entry[0] === identity.conditions.width &&
    entry[1] === identity.conditions.height
    ? entry
    : null;
}

/**
 * 始めたときの盤面を見れば分かる、問題の特徴。
 * `maximumClue` はいちばん大きい数字で、いちばん広い島のマスの数。
 */
export type NurikabeProblemFeatures = {
  width: number;
  height: number;
  maximumClue: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、盤を復元せず項目の文字列から数字を読む。 */
function getNurikabePoolEntryFeatures([
  width,
  height,
  board,
]: NurikabeProblemPoolEntry): NurikabeProblemFeatures {
  let maximumClue = 0;
  for (const character of board) {
    if (character !== ".") {
      maximumClue = Math.max(maximumClue, Number.parseInt(character, 36));
    }
  }
  return { width, height, maximumClue };
}

export function findNurikabePoolProblemFeatures(
  difficulty: NurikabeDifficulty,
  problemId: string,
): NurikabeProblemFeatures | null {
  const entry = findNurikabePoolEntryByProblemId(difficulty, problemId);
  return entry ? getNurikabePoolEntryFeatures(entry) : null;
}

export const nurikabeProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ width, height }) {
      return createBoardSizeFeatureValue(height, width);
    },
  },
  {
    id: "largest-island",
    getValue({ maximumClue }) {
      return createCountFeatureValue(maximumClue);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<NurikabeProblemFeatures>[];

export type NurikabeProblemFeatureAxisId =
  (typeof nurikabeProblemFeatureAxes)[number]["id"];

export const _private = { getNurikabePoolEntryFeatures };
