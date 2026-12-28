import { countCells } from "@/games/lights-off/problem/generation/cell-set";
import reference from "@/games/lights-off/problem/generation/reading-reference.json";
import {
  listLightsOffSmallBoardProblems,
  pickLightsOffSmallBoardProblems,
  turnLightsOffSolutionsApart,
} from "@/games/lights-off/problem/generation/small-board";
import {
  getOrientationKey,
  lightsOffCloseness,
  listOrientations,
  measureLightsOffCloseness,
} from "@/games/lights-off/problem/generation/symmetry";
import { createProblemSeededRandom } from "@/games/problem-seed";

const problems = listLightsOffSmallBoardProblems("1");
const picked = pickLightsOffSmallBoardProblems(
  problems,
  new Map([
    [3, 40],
    [4, 60],
  ]),
  createProblemSeededRandom("small-board"),
);

function countByPressCount(
  counted: readonly { pressCount: number }[],
): Record<string, number> {
  return Object.fromEntries(
    [...Map.groupBy(counted, ({ pressCount }) => `k${pressCount}`)].map(
      ([key, group]) => [key, group.length],
    ),
  );
}

describe("listLightsOffSmallBoardProblems", () => {
  test("別に作ったモデルで数え上げたレベル1の問題の数と、押す数ごとに一致すること", () => {
    const counts = countByPressCount(problems);

    expect(counts).toEqual(reference.levelOneCounts);
  });
});

describe("pickLightsOffSmallBoardProblems", () => {
  test("押す数ごとに決めた数まで採ること", () => {
    const counts = countByPressCount(picked);

    expect(counts).toEqual({ k3: 40, k4: 60 });
  });

  test("1つを足し引きするか隣へずらしただけの問題を、一緒に採らないこと", () => {
    const orientations = picked.map(({ solution }) =>
      listOrientations(5, solution),
    );

    const closest = Math.min(
      ...picked.flatMap(({ solution }, index) =>
        orientations
          .slice(0, index)
          .map((other) => measureLightsOffCloseness(5, solution, other)),
      ),
    );

    expect(closest).toBeGreaterThan(lightsOffCloseness.oneShifted);
  });
});

describe("turnLightsOffSolutionsApart", () => {
  const solutions = picked.map(({ solution }) => ({ size: 5, solution }));

  function countLookalikes(turned: readonly bigint[]): number {
    return turned.flatMap((left, index) =>
      turned.slice(0, index).filter((right) => countCells(left ^ right) <= 2),
    ).length;
  }

  test("答えを回転・裏返しだけで変え、同じ向きで1つしか違わない組を減らすこと", () => {
    const turned = turnLightsOffSolutionsApart(
      solutions,
      createProblemSeededRandom("orientation"),
    );

    expect(turned.map((solution) => getOrientationKey(5, solution))).toEqual(
      solutions.map(({ solution }) => solution),
    );
    expect(countLookalikes(turned)).toBeLessThan(
      countLookalikes(solutions.map(({ solution }) => solution)),
    );
  });
});
