import { isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";
import type { TangramSetup } from "@/games/tangram/puzzle/board";
import {
  compareLengths,
  type ExactLength,
  getLengthSign,
  toDecimalLength,
} from "@/games/tangram/puzzle/exact-length";
import {
  doEdgesMeet,
  getDoubleArea,
  getTurnSide,
  isEdgeTurnedByEighths,
  isSamePoint,
  listPolygonEdges,
  type TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  formatTangramOutline,
  parseTangramOrientations,
  parseTangramOutline,
} from "@/games/tangram/puzzle/notation";
import {
  TANGRAM_DOUBLE_AREA,
  TANGRAM_SMALL_LEG,
} from "@/games/tangram/puzzle/pieces";

/** どの埋め方でもクリアなので、答えの置き方は持たない。 */
export type TangramProblem = TangramSetup;

/** 同じ identity から別の問題ができるようになったら上げる。問題は影の輪郭と始めの向きだけで決まるので、候補の生成の手順を変えるだけなら上げない。 */
export const TANGRAM_GENERATOR_VERSION = "1";

/** `initialOrientations` は、手元に並ぶピースの向き（`parseTangramOrientations` の記法）。 */
export type TangramGenerationConditions = {
  initialOrientations: string;
};

/**
 * `seed` は影の輪郭（`formatTangramOutline` の記法）。影のいちばん上といちばん左を 0 とし、いちばん上の角のうち左のものから
 * 時計回りに並べる。
 */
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

/** プレイ画面で指で扱える大きさに描ける、影の大きさの上限。いちばん小さい三角形の短い辺を 1 とする。 */
const TANGRAM_OUTLINE_MAX_SIZE = { width: 8.6, height: 7.6 } as const;

function findLengthRange(lengths: readonly ExactLength[]) {
  const sorted = lengths.toSorted(compareLengths);
  return { minimum: sorted[0]!, maximum: sorted.at(-1)! };
}

/** 同じ影がいつも同じ identity になるよう、輪郭の書き方を1つに決める。 */
function assertOutlineNormalized(outline: TangramPolygon): void {
  const [top, left] = [
    findLengthRange(outline.map(({ y }) => y)).minimum,
    findLengthRange(outline.map(({ x }) => x)).minimum,
  ];
  if (getLengthSign(top) !== 0 || getLengthSign(left) !== 0) {
    throw new RangeError("Tangram outline must touch the top and left axes");
  }
  const topCorners = outline.filter(({ y }) => getLengthSign(y) === 0);
  const { minimum } = findLengthRange(topCorners.map(({ x }) => x));
  if (!isSamePoint(outline[0]!, { x: minimum, y: top })) {
    throw new RangeError(
      "Tangram outline must start at the leftmost of its topmost corners",
    );
  }
}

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
  if (
    edges.some((edge, index) =>
      edges
        // 隣の辺とは、いつも角で触れる。
        .slice(index + 2, index === 0 ? -1 : undefined)
        .some((other) => doEdgesMeet(edge, other)),
    )
  ) {
    throw new RangeError("Tangram outline must not touch itself");
  }
  // 面積の符号で、輪郭が時計回りに並んでいることも確かめる。
  if (compareLengths(getDoubleArea(outline), TANGRAM_DOUBLE_AREA) !== 0) {
    throw new RangeError("Tangram outline must have the area of the pieces");
  }
  assertOutlineNormalized(outline);
  const [width, height] = [
    outline.map(({ x }) => x),
    outline.map(({ y }) => y),
  ].map(
    (lengths) =>
      toDecimalLength(findLengthRange(lengths).maximum) / TANGRAM_SMALL_LEG,
  );
  if (
    width! > TANGRAM_OUTLINE_MAX_SIZE.width ||
    height! > TANGRAM_OUTLINE_MAX_SIZE.height
  ) {
    throw new RangeError("Tangram outline must fit on the play screen");
  }
}

export function createTangramProblem({
  seed,
  conditions: { initialOrientations },
}: TangramProblemIdentity): TangramProblem {
  const outline = parseTangramOutline(seed);
  if (formatTangramOutline(outline) !== seed) {
    throw new RangeError(
      `Tangram outline must use the formatted notation: ${seed}`,
    );
  }
  const problem = {
    outline,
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
