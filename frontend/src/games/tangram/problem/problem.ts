import { isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";
import type { TangramSetup } from "@/games/tangram/puzzle/board";
import { compareLengths } from "@/games/tangram/puzzle/exact-length";
import {
  getDoubleArea,
  getTurnSide,
  isEdgeTurnedByEighths,
  listPolygonEdges,
} from "@/games/tangram/puzzle/geometry";
import {
  parseTangramOrientations,
  parseTangramOutline,
} from "@/games/tangram/puzzle/notation";
import { TANGRAM_DOUBLE_AREA } from "@/games/tangram/puzzle/pieces";

/** どの埋め方でもクリアなので、答えの置き方は持たない。 */
export type TangramProblem = TangramSetup;

/** 同じ identity から別の問題ができるようになったら上げる。問題は影の輪郭と始めの向きだけで決まるので、候補の生成の手順を変えるだけなら上げない。 */
export const TANGRAM_GENERATOR_VERSION = "1";

/** `initialOrientations` は、手元に並ぶピースの向き（`parseTangramOrientations` の記法）。 */
export type TangramGenerationConditions = {
  initialOrientations: string;
};

/** `seed` は影の輪郭（`parseTangramOutline` の記法）。 */
export type TangramProblemIdentity = {
  generatorVersion: typeof TANGRAM_GENERATOR_VERSION;
  seed: string;
  conditions: TangramGenerationConditions;
};

export type TangramRecordedProblemIdentity = RecordedProblemIdentity;

export type TangramIdentifiedProblem = {
  problem: TangramProblem;
  identity: TangramProblemIdentity;
};

export function assertTangramProblem({ outline }: TangramProblem): void {
  const edges = listPolygonEdges(outline);
  if (!edges.every(([start, end]) => isEdgeTurnedByEighths(start, end))) {
    throw new RangeError(
      "Tangram outline must turn by multiples of 45 degrees",
    );
  }
  if (
    edges.some(
      ([start, end], index) =>
        getTurnSide(start, end, edges[(index + 1) % edges.length]![1]) === 0,
    )
  ) {
    throw new RangeError("Tangram outline must list only its corners");
  }
  // 面積の符号で、輪郭が時計回りに並んでいることも確かめる。
  if (compareLengths(getDoubleArea(outline), TANGRAM_DOUBLE_AREA) !== 0) {
    throw new RangeError("Tangram outline must have the area of the pieces");
  }
}

export function createTangramProblem({
  seed,
  conditions: { initialOrientations },
}: TangramProblemIdentity): TangramProblem {
  const problem = {
    outline: parseTangramOutline(seed),
    initialOrientations: parseTangramOrientations(initialOrientations),
  };
  assertTangramProblem(problem);
  return problem;
}

export function isCurrentTangramProblemIdentity(
  value: unknown,
): value is TangramProblemIdentity {
  if (
    !isRecordObject(value) ||
    value.generatorVersion !== TANGRAM_GENERATOR_VERSION ||
    typeof value.seed !== "string" ||
    !isRecordObject(value.conditions) ||
    typeof value.conditions.initialOrientations !== "string"
  ) {
    return false;
  }
  try {
    createTangramProblem(value as TangramProblemIdentity);
    return true;
  } catch {
    return false;
  }
}

export function isTangramRecordedProblemIdentity(
  value: unknown,
): value is TangramRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: TANGRAM_GENERATOR_VERSION,
    isProblemIdentity: isCurrentTangramProblemIdentity,
  });
}
