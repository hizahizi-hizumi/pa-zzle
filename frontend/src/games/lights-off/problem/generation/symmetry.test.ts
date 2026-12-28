import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import reference from "@/games/lights-off/problem/generation/supply-reference.json";
import {
  getOrientationKey,
  lightsOffCloseness,
  listOrientations,
  measureLightsOffCloseness,
} from "@/games/lights-off/problem/generation/symmetry";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

function readSolution(encodedSolution: string) {
  const { size, flags } = decodeLightsOffSolution(encodedSolution);
  return { size, solution: toCellSet(listFlaggedLightsOffCells(flags)) };
}

describe("listOrientations", () => {
  const cells = toCellSet([0, 1, 7]);

  test("対称でない集まりを、互いに異なる8通りにし、1つ目を元のままにすること", () => {
    const orientations = listOrientations(5, cells);

    expect(orientations[0]).toBe(cells);
    expect(new Set(orientations).size).toBe(8);
  });
});

describe("getOrientationKey", () => {
  const orientations = listOrientations(5, toCellSet([0, 1, 7]));

  test("8通りの向きのどれからも、同じ値を返すこと", () => {
    const keys = orientations.map((cells) => getOrientationKey(5, cells));

    expect(new Set(keys).size).toBe(1);
  });
});

describe("measureLightsOffCloseness", () => {
  // 期待値は導入調査の調査コードが書き出した値（supply-reference.json の source）。
  const pairs = reference.closePairs.map(({ left, right }) => {
    const { size, solution } = readSolution(left);
    return {
      size,
      solution,
      orientations: listOrientations(size, readSolution(right).solution),
    };
  });

  test("調査の組の全部で、近さが一致すること", () => {
    const closenesses = pairs.map(({ size, solution, orientations }) =>
      measureLightsOffCloseness(size, solution, orientations),
    );

    expect(closenesses).toEqual(
      reference.closePairs.map(({ closeness }) =>
        Math.min(closeness, lightsOffCloseness.distinct),
      ),
    );
  });
});
