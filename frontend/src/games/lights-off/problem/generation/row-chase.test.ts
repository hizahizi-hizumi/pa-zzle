import { chaseLightsOffRows } from "@/games/lights-off/problem/generation/row-chase";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";

describe("chaseLightsOffRows", () => {
  const cases = [
    [
      "上の段を押さなくてよい明かりは、全部消える",
      ["-#---", "###--", "-#---", "-----", "-----"],
      [6],
      true,
    ],
    [
      "上の段を押す明かりは、残る",
      ["###--", "-#---", "-----", "-----", "-----"],
      [5, 6, 7, 13, 15, 16, 18, 19, 23],
      false,
    ],
  ] as const;

  test.each(cases)("%sこと", (_, rows, expectedCells, expectedAllOff) => {
    const { board, flags } = parseLightsOffGrid(rows);
    const { lights, pressedCells } = chaseLightsOffRows(board, flags);

    expect(pressedCells).toEqual(expectedCells);
    expect(areAllLightsOff(lights)).toBe(expectedAllOff);
  });
});
