import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import {
  lightsOffCloseness,
  listOrientations,
  measureLightsOffCloseness,
} from "@/games/lights-off/problem/generation/symmetry";

describe("listOrientations", () => {
  const cells = toCellSet([0, 1, 7]);

  test("対称でない集まりを、互いに異なる8通りにし、1つ目を元のままにすること", () => {
    const orientations = listOrientations(5, cells);

    expect(orientations[0]).toBe(cells);
    expect(new Set(orientations).size).toBe(8);
  });
});

describe("measureLightsOffCloseness", () => {
  /** 右へ90度回した `[0, 1, 7]`。 */
  const turnedCells = [4, 9, 13];
  const cases = [
    ["回すと重なる", turnedCells, lightsOffCloseness.same],
    ["1マス多い", [...turnedCells, 20], lightsOffCloseness.oneAdded],
    ["1マスが隣へずれた", [4, 9, 12], lightsOffCloseness.oneShifted],
    ["1マスが離れた所へ動いた", [4, 9, 20], lightsOffCloseness.oneMoved],
    ["2マスが動いた", [4, 20, 24], lightsOffCloseness.distinct],
  ] as const;

  test.each(cases)("%s答えの近さを返すこと", (_, cells, expected) => {
    const closeness = measureLightsOffCloseness(
      5,
      toCellSet([0, 1, 7]),
      listOrientations(5, toCellSet(cells)),
    );

    expect(closeness).toBe(expected);
  });
});
