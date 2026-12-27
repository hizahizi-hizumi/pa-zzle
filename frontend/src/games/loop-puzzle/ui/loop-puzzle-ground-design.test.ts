import {
  loopEnclosureColor,
  loopPuzzleGroundDesign,
} from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const colors = {
  ground: "var(--play-ground-color)",
  groundCut: "var(--play-ground-cut)",
  enclosure: loopEnclosureColor,
  dot: "var(--play-rule-strong)",
  own: "var(--play-own-color)",
  mark: "var(--play-mark)",
  given: "var(--play-given)",
  done: "var(--play-done)",
  touch: "var(--play-touch)",
  wrong: "var(--play-wrong)",
} as const;

type ColorName = keyof typeof colors;

const meter = createPlayColorMeter(loopPuzzleGroundDesign);

function getContrastRatio(
  foreground: ColorName,
  background: ColorName,
): number {
  return meter.getContrastRatio(colors[foreground], colors[background]);
}

describe("loopPuzzleGroundDesign", () => {
  test.each([
    ["これから使う数字と背景", "given", "ground", 6],
    ["数が合った数字と背景", "done", "ground", 2.3],
    ["数が合った数字と背景の濃い側", "done", "groundCut", 2.3],
    ["数が合った数字と、輪の中", "done", "enclosure", 3],
    ["×と背景", "mark", "ground", 2],
    ["使っていない点と背景", "dot", "ground", 1.7],
    ["輪の中と背景", "enclosure", "ground", 1.5],
    ["引いた線と背景", "own", "ground", 3],
    ["引いた線と、輪の中", "own", "enclosure", 3],
    ["線の多すぎる数字の丸と、その中の数字", "touch", "wrong", 4.5],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test.each([
    ["済んだ数字", "done", 1.35],
    ["×", "mark", 1.35],
    ["点", "dot", 1.25],
  ] as const)(
    "引いた線とこれから使う数字を、%sより目立たせること",
    (_, quiet, minimum) => {
      const prominent = (["own", "given"] as const).map((name) =>
        getContrastRatio(name, "ground"),
      );

      const ratio = Math.min(...prominent) / getContrastRatio(quiet, "ground");

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("完成した輪の中を、斜めの境目の明るさの差より大きく明るくすること", () => {
    const ratio = meter.getContrastRatioAcrossSplit(
      colors.ground,
      colors.enclosure,
    );

    expect(ratio).toBeGreaterThanOrEqual(1.25);
  });
});
