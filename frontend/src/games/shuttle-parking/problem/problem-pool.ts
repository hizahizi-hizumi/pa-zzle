import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type {
  SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION,
  ShuttleParkingDifficulty,
} from "@/games/shuttle-parking/difficulty";
import {
  readShuttleParkingSeedLotSize,
  restoreShuttleParkingProblem,
  SHUTTLE_PARKING_GENERATOR_VERSION,
  type ShuttleParkingIdentifiedProblem,
  type ShuttleParkingProblemIdentity,
} from "@/games/shuttle-parking/problem/problem";
import problemPoolJson from "@/games/shuttle-parking/problem/problem-pool.json";

/** 問題そのものの符号（`ShuttleParkingProblemIdentity` の `seed`）。 */
export type ShuttleParkingProblemPoolEntry = string;

export type ShuttleParkingProblemPool = {
  generatorVersion: typeof SHUTTLE_PARKING_GENERATOR_VERSION;
  /** 判定を変えたら問題集を作り直す。 */
  difficultyModelVersion: typeof SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION;
  levels: Record<
    ShuttleParkingDifficulty,
    readonly ShuttleParkingProblemPoolEntry[]
  >;
};

const problemPool = problemPoolJson as unknown as ShuttleParkingProblemPool;

function getShuttleParkingPoolDifficultyModelVersion(): string {
  return problemPool.difficultyModelVersion;
}

function createShuttleParkingSeedIdentity(
  seed: string,
): ShuttleParkingProblemIdentity {
  return {
    generatorVersion: SHUTTLE_PARKING_GENERATOR_VERSION,
    seed,
    conditions: { size: readShuttleParkingSeedLotSize(seed) },
  };
}

export function restoreShuttleParkingSeed(
  seed: string,
): ShuttleParkingIdentifiedProblem {
  return restoreShuttleParkingProblem(createShuttleParkingSeedIdentity(seed));
}

export function listShuttleParkingPoolEntries(
  difficulty: ShuttleParkingDifficulty,
): readonly ShuttleParkingProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  createShuttleParkingSeedIdentity,
);

/** 問題集の並び順で返す。 */
export function listShuttleParkingPoolProblemIds(
  difficulty: ShuttleParkingDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findShuttleParkingPoolEntryByProblemId(
  difficulty: ShuttleParkingDifficulty,
  problemId: string,
): ShuttleParkingProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type ShuttleParkingProblemFeatures = {
  passengerCount: number;
  /** 列で同じ色が続くまとまりの数。 */
  colorRunCount: number;
};

// 図鑑は1レベル500問をまとめて読むので、問題を復元せずに符号から読む。
export function findShuttleParkingPoolProblemFeatures(
  difficulty: ShuttleParkingDifficulty,
  problemId: string,
): ShuttleParkingProblemFeatures | null {
  const passengers = findShuttleParkingPoolEntryByProblemId(
    difficulty,
    problemId,
  )
    ?.split("-")
    .at(-1);
  return passengers
    ? {
        passengerCount: passengers.length,
        colorRunCount: passengers.match(/(.)\1*/g)?.length ?? 0,
      }
    : null;
}

export const shuttleParkingProblemFeatureAxes = [
  {
    id: "passenger-count",
    getValue({ passengerCount }) {
      return createCountFeatureValue(passengerCount);
    },
  },
  {
    id: "color-run-count",
    getValue({ colorRunCount }) {
      return createCountFeatureValue(colorRunCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<ShuttleParkingProblemFeatures>[];

export type ShuttleParkingProblemFeatureAxisId =
  (typeof shuttleParkingProblemFeatureAxes)[number]["id"];

export const _private = { getShuttleParkingPoolDifficultyModelVersion };
