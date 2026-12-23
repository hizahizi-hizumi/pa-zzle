import {
  compareMake24Ways,
  type Make24Way,
} from "@/games/make-24/problem/generation/answer-ways";
import {
  compareMake24WayPaths,
  findLightestMake24Path,
  measureMake24FormStage,
} from "@/games/make-24/problem/generation/form-stage";
import type { Make24FormStage } from "@/games/make-24/problem/problem";

export type Make24EasiestWay = {
  way: Make24Way;
  formStage: Make24FormStage;
};

/** いちばん気づきやすい作り方。形の段が最も低い中で、途中の数が最も小さく済むもの。`ways` の並びには依らない。 */
export function findEasiestMake24Way(
  ways: readonly Make24Way[],
): Make24EasiestWay | null {
  return (
    ways
      .map((way) => ({
        way,
        formStage: measureMake24FormStage(way),
        path: findLightestMake24Path(way.node),
      }))
      .sort(
        (left, right) =>
          left.formStage - right.formStage ||
          compareMake24WayPaths(left.path, right.path) ||
          compareMake24Ways(left.way, right.way),
      )[0] ?? null
  );
}
