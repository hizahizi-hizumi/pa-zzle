import {
  compareMake24Ways,
  type Make24Way,
} from "@/games/make-24/problem/generation/answer-ways";
import {
  compareMake24WayPaths,
  findLightestMake24Path,
  measureMake24FormStage,
} from "@/games/make-24/problem/generation/form-stage";
import { countMake24WrittenTokens } from "@/games/make-24/problem/generation/written-formula";
import type {
  Make24FormStage,
  Make24WrittenTokenCount,
} from "@/games/make-24/problem/problem";

/** `writtenTokenCount` は、同じくらい気づきやすい作り方のうち、いちばん短い式に書く数・記号・かっこの数。 */
export type Make24EasiestWay = {
  way: Make24Way;
  formStage: Make24FormStage;
  writtenTokenCount: Make24WrittenTokenCount;
};

type RankedWay = {
  way: Make24Way;
  formStage: Make24FormStage;
  path: ReturnType<typeof findLightestMake24Path>;
};

/** 形の段が低いほど、同じ段では途中の数が小さいほど、気づきやすい。 */
function compareNoticeability(left: RankedWay, right: RankedWay): number {
  return (
    left.formStage - right.formStage ||
    compareMake24WayPaths(left.path, right.path)
  );
}

/** いちばん気づきやすい作り方。`ways` の並びには依らない。 */
export function findEasiestMake24Way(
  ways: readonly Make24Way[],
): Make24EasiestWay | null {
  const ranked = ways
    .map((way) => ({
      way,
      formStage: measureMake24FormStage(way),
      path: findLightestMake24Path(way.node),
    }))
    .sort(
      (left, right) =>
        compareNoticeability(left, right) ||
        compareMake24Ways(left.way, right.way),
    );
  const [easiest] = ranked;
  if (!easiest) {
    return null;
  }
  const [writtenTokenCount = countMake24WrittenTokens(easiest.way)] = ranked
    .filter((other) => compareNoticeability(easiest, other) === 0)
    .map(({ way }) => countMake24WrittenTokens(way))
    .sort((left, right) => left - right);
  return {
    way: easiest.way,
    formStage: easiest.formStage,
    writtenTokenCount,
  };
}
