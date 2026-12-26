import {
  loopEnclosureColor,
  loopPuzzleGroundDesign,
} from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const colors = {
  ground: "var(--play-ground-color)",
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

  test("引いた線とこれから使う数字を、済んだ数字・×・点より目立たせること", () => {
    const quiet = (["done", "mark", "dot"] as const).map((name) =>
      getContrastRatio(name, "ground"),
    );
    const prominent = (["own", "given"] as const).map((name) =>
      getContrastRatio(name, "ground"),
    );

    expect(Math.min(...prominent)).toBeGreaterThan(Math.max(...quiet) * 1.4);
  });

  test("完成した輪の中を、斜めの境目の明るさの差より大きく明るくすること", () => {
    const ratio = meter.getContrastRatioAcrossSplit(
      colors.ground,
      colors.enclosure,
    );

    expect(ratio).toBeGreaterThanOrEqual(1.25);
  });
});
