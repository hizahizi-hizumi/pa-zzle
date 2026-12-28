import {
  arrangeLightsOffPool,
  countLightsOffLayouts,
  createLightsOffPoolCandidate,
  getHeavyTotalCost,
  shareOutLightsOffProblems,
} from "@/games/lights-off/problem/generation/pool-rules";
import reference from "@/games/lights-off/problem/generation/supply-reference.json";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

// 期待値は導入調査の調査コードが書き出した値（supply-reference.json の source）。
const orders = reference.orders.map(({ problems, heavyLine, order }) => ({
  heavyLine,
  order,
  candidates: problems.map(([encodedSolution, , , totalCost]) => {
    const { board, flags } = decodeLightsOffSolution(String(encodedSolution));
    const lights = applyLightsOffPresses(
      board,
      flags.map(() => false),
      flags,
    );
    return createLightsOffPoolCandidate({
      encodedSolution: String(encodedSolution),
      lightCount: lights.filter(Boolean).length,
      totalCost: Number(totalCost),
    });
  }),
}));

describe("arrangeLightsOffPool", () => {
  test("調査の問題の全部で、並びが一致すること", () => {
    const arranged = orders.map(({ candidates }) =>
      arrangeLightsOffPool(candidates).map((candidate) =>
        candidates.indexOf(candidate),
      ),
    );

    expect(arranged).toEqual(orders.map(({ order }) => order));
  });
});

describe("getHeavyTotalCost", () => {
  test("調査の問題の全部で、重い問題とみなす線が一致すること", () => {
    const heavyTotalCosts = orders.map(({ candidates }) =>
      getHeavyTotalCost(candidates),
    );

    expect(heavyTotalCosts).toEqual(orders.map(({ heavyLine }) => heavyLine));
  });
});

describe("countLightsOffLayouts", () => {
  test.each([2, 3, 4, 5, 6])(
    "6×6 に穴を %i つ開ける形の数が、調査と一致すること",
    (holeCount) => {
      const layoutCount = countLightsOffLayouts(6, holeCount);

      expect(layoutCount).toBe(
        Object.entries(reference.layouts).find(
          ([key]) => key === `6x6/${holeCount}`,
        )?.[1],
      );
    },
  );
});

describe("shareOutLightsOffProblems", () => {
  const cases = [
    ["上限が無ければ同じ数ずつ", 9, [100, 100, 100], [3, 3, 3]],
    ["割り切れない分を前の組へ", 11, [100, 100, 100], [4, 4, 3]],
    ["上限に届いた組の余りをほかの組へ", 12, [2, 100, 100], [2, 5, 5]],
    ["全部の上限に届いたら上限まで", 12, [2, 3], [2, 3]],
  ] as const;

  test.each(cases)("%s割り当てること", (_, total, limits, expected) => {
    const shares = shareOutLightsOffProblems(total, limits);

    expect(shares).toEqual(expected);
  });
});
