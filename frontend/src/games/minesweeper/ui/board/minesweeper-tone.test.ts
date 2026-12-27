import {
  getMinesweeperNumberClassName,
  minesweeperToneClassNames,
} from "@/games/minesweeper/ui/board/minesweeper-tone";
import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } = createPlayColorMeter(
  minesweeperGroundDesign,
);

// Tailwind がクラス名を静的に読めるよう、色はクラス名に直に書いてある。
const covered =
  /bg-\[(#[\da-f]{6})\]/.exec(minesweeperToneClassNames.covered)?.[1] ?? "";
const ground = "var(--play-ground-color)";
const opened = "var(--play-touch)";

describe("盤面の色", () => {
  const cases = [
    ["伏せたマスと背景", covered, ground, 1.4],
    ["伏せたマスと開いたマス", covered, opened, 2],
    ["旗の布と伏せたマス", "var(--play-touch)", covered, 2],
    ["旗の縁と伏せたマス", "var(--play-own-color)", covered, 3],
    [
      "いちばん薄い数字の「1」と開いたマス",
      "var(--play-line-color)",
      opened,
      4.5,
    ],
    [
      "「1」と、決め終えた数字",
      "var(--play-line-color)",
      "var(--play-done)",
      1.8,
    ],
    ["決め終えた数字と開いたマス", "var(--play-done)", opened, 2.3],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("境目の明るい側の伏せたマスと、濃い側の背景を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(covered, ground);

    expect(ratio).toBeGreaterThanOrEqual(1.27);
  });
});

describe("getMinesweeperNumberClassName", () => {
  test("1・2・3 と決め終えた数字を、どれも違う見た目にすること", () => {
    const looks = [
      { adjacentMineCount: 1, settled: false },
      { adjacentMineCount: 2, settled: false },
      { adjacentMineCount: 3, settled: false },
      { adjacentMineCount: 1, settled: true },
    ].map(getMinesweeperNumberClassName);

    expect(new Set(looks).size).toBe(looks.length);
  });
});
