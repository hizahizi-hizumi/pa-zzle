import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import {
  chaseLightsOffRows,
  listRowChaseClears,
} from "@/games/lights-off/problem/generation/row-chase";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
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
    ["すぐ下が穴の明かりは、押さずに残る", ["-#-", "-.-", "---"], [], false],
  ] as const;

  test.each(cases)("%sこと", (_, rows, expectedCells, expectedAllOff) => {
    const { board, flags } = parseLightsOffGrid(rows);
    const { lights, pressedCells } = chaseLightsOffRows(board, flags);

    expect(pressedCells).toEqual(expectedCells);
    expect(areAllLightsOff(lights)).toBe(expectedAllOff);
  });
});

describe("listRowChaseClears", () => {
  const cases = [
    [
      "上の辺だけを押す明かりは、上の辺を上に向けたときだけ残る",
      ["###--", "-#---", "-----", "-----", "-----"],
      { cleared: 6, first: false },
    ],
    [
      "真ん中だけを押す明かりは、どの向きでも消える",
      ["-----", "--#--", "-###-", "--#--", "-----"],
      { cleared: 8, first: true },
    ],
  ] as const;

  test.each(cases)("%sこと", (_, rows, expected) => {
    const { board, flags } = parseLightsOffGrid(rows);
    const clears = listRowChaseClears(
      board.size,
      toCellSet(listFlaggedLightsOffCells(flags)),
    );

    expect(clears).toHaveLength(8);
    expect({
      cleared: clears.filter(Boolean).length,
      first: clears[0],
    }).toEqual(expected);
  });
});
