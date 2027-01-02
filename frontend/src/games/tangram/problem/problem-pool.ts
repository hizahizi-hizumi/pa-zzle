import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import {
  createTangramProblem,
  TANGRAM_GENERATOR_VERSION,
  type TangramIdentifiedProblem,
  type TangramProblemIdentity,
} from "@/games/tangram/problem/problem";
import problemPoolJson from "@/games/tangram/problem/problem-pool.json";
import type { TangramWorkload } from "@/games/tangram/problem/workload";
import {
  listPolygonEdges,
  measureEdge,
  type TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import { parseTangramOutline } from "@/games/tangram/puzzle/notation";

/**
 * 問題集の1問。identity の `seed` と `initialOrientations` に、生成時に測った `TangramWorkload` の
 * `expectedMisplacementCount` を続ける。
 */
export type TangramProblemPoolEntry = readonly [
  outline: string,
  initialOrientations: string,
  expectedMisplacementCount: number,
];

export type TangramPooledProblem = TangramIdentifiedProblem & {
  workload: TangramWorkload;
};

export type TangramProblemPool = {
  generatorVersion: typeof TANGRAM_GENERATOR_VERSION;
  levels: Record<TangramDifficulty, readonly TangramProblemPoolEntry[]>;
};

const { levels } = problemPoolJson as unknown as TangramProblemPool;

export function toTangramPoolIdentity([
  outline,
  initialOrientations,
]: TangramProblemPoolEntry): TangramProblemIdentity {
  return {
    generatorVersion: TANGRAM_GENERATOR_VERSION,
    seed: outline,
    conditions: { initialOrientations },
  };
}

export function toTangramPooledProblem(
  entry: TangramProblemPoolEntry,
): TangramPooledProblem {
  const identity = toTangramPoolIdentity(entry);
  const [, , expectedMisplacementCount] = entry;
  return {
    problem: createTangramProblem(identity),
    identity,
    workload: { expectedMisplacementCount },
  };
}

export function listTangramPoolEntries(
  difficulty: TangramDifficulty,
): readonly TangramProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toTangramPoolIdentity);

export function listTangramPoolProblemIds(
  difficulty: TangramDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findTangramPoolEntryByProblemId(
  difficulty: TangramDifficulty,
  problemId: string,
): TangramProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

/** `cornerCount` は影の輪郭の角の数で、へこんだ角も数える。`sharpCornerCount` は、そのうち影の内側が45度の角の数。 */
export type TangramProblemFeatures = {
  cornerCount: number;
  sharpCornerCount: number;
};

/** 45度の角は、進む向きが右へ135度曲がる。辺は45度の倍数を向くので、右へ直角より大きく曲がる角がそれだけになる。 */
function countSharpCorners(outline: TangramPolygon): number {
  const directions = listPolygonEdges(outline).map(
    ([start, end]) => measureEdge(start, end).direction,
  );
  return directions.filter((next, index) => {
    const previous = directions.at(index - 1)!;
    const turnsRight = previous.x * next.y - previous.y * next.x > 0;
    const turnsBack = previous.x * next.x + previous.y * next.y < 0;
    return turnsRight && turnsBack;
  }).length;
}

export function findTangramPoolProblemFeatures(
  difficulty: TangramDifficulty,
  problemId: string,
): TangramProblemFeatures | null {
  const entry = findTangramPoolEntryByProblemId(difficulty, problemId);
  if (entry === null) {
    return null;
  }
  const outline = parseTangramOutline(entry[0]);
  return {
    cornerCount: outline.length,
    sharpCornerCount: countSharpCorners(outline),
  };
}

export const tangramProblemFeatureAxes = [
  {
    id: "silhouette-corner",
    getValue({ cornerCount }) {
      return createCountFeatureValue(cornerCount);
    },
  },
  {
    id: "sharp-corner",
    getValue({ sharpCornerCount }) {
      return createCountFeatureValue(sharpCornerCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<TangramProblemFeatures>[];

export type TangramProblemFeatureAxisId =
  (typeof tangramProblemFeatureAxes)[number]["id"];
