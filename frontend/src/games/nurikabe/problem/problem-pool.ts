import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  type NurikabeFixedProblem,
  nurikabeFixedProblems,
} from "@/games/nurikabe/problem/fixed-problems";
import {
  assertNurikabeProblem,
  getNurikabeSolveWorkload,
  NURIKABE_GENERATOR_VERSION,
  type NurikabeIdentifiedProblem,
  type NurikabeProblemIdentity,
  type NurikabeSolveWorkload,
} from "@/games/nurikabe/problem/problem";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import {
  createBoardSizeFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex, type ProblemId } from "@/games/problem-id";

export type NurikabeProblemPoolEntry = NurikabeFixedProblem;

export type NurikabePooledProblem = NurikabeIdentifiedProblem & {
  workload: NurikabeSolveWorkload;
};

const problemPoolLevels: Readonly<
  Record<NurikabeDifficulty, readonly NurikabeProblemPoolEntry[]>
> = {
  "1": [nurikabeFixedProblems["1"]],
  "2": [nurikabeFixedProblems["2"]],
  "3": [nurikabeFixedProblems["3"]],
  "4": [nurikabeFixedProblems["4"]],
  "5": [nurikabeFixedProblems["5"]],
};

function readEntrySize({ rows }: NurikabeProblemPoolEntry): {
  width: number;
  height: number;
} {
  return { width: rows[0]?.length ?? 0, height: rows.length };
}

/** 例: 盤 7×7・seed 101 は `nk-polishkeep-101`。 */
export function toNurikabePoolIdentity(
  entry: NurikabeProblemPoolEntry,
): NurikabeProblemIdentity {
  return {
    generatorVersion: NURIKABE_GENERATOR_VERSION,
    seed: `nk-polishkeep-${entry.seed}`,
    conditions: readEntrySize(entry),
  };
}

export function toNurikabePooledProblem(
  entry: NurikabeProblemPoolEntry,
): NurikabePooledProblem {
  const problem = parseNurikabeClueRows(entry.rows);
  assertNurikabeProblem(problem);
  return {
    problem,
    identity: toNurikabePoolIdentity(entry),
    workload: getNurikabeSolveWorkload(problem),
  };
}

export function listNurikabePoolEntries(
  difficulty: NurikabeDifficulty,
): readonly NurikabeProblemPoolEntry[] {
  return problemPoolLevels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPoolLevels,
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

export function findNurikabePoolEntry(
  identity: NurikabeProblemIdentity,
): NurikabeProblemPoolEntry | null {
  const entries = Object.values(problemPoolLevels).flat();
  return (
    entries.find((entry) => {
      const { generatorVersion, seed, conditions } =
        toNurikabePoolIdentity(entry);
      return (
        generatorVersion === identity.generatorVersion &&
        seed === identity.seed &&
        conditions.width === identity.conditions.width &&
        conditions.height === identity.conditions.height
      );
    }) ?? null
  );
}

/** 始めたときの盤面を見れば分かる、問題の特徴。 */
export type NurikabeProblemFeatures = {
  width: number;
  height: number;
};

/** 図鑑の絞り込みでレベルの全問について求めるので、問題を復元せず問題集の項目から求める。 */
export function findNurikabePoolProblemFeatures(
  difficulty: NurikabeDifficulty,
  problemId: string,
): NurikabeProblemFeatures | null {
  const entry = findNurikabePoolEntryByProblemId(difficulty, problemId);
  return entry ? readEntrySize(entry) : null;
}

export const nurikabeProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ width, height }) {
      return createBoardSizeFeatureValue(height, width);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<NurikabeProblemFeatures>[];

export type NurikabeProblemFeatureAxisId =
  (typeof nurikabeProblemFeatureAxes)[number]["id"];
