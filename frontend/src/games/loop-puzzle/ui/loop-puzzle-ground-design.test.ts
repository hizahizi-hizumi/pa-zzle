import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const colors = {
  ground: "var(--play-ground-color)",
  groundCut: "var(--play-ground-cut)",
  dot: "var(--play-rule-strong)",
  own: "var(--play-own-color)",
  mark: "var(--play-mark)",
  given: "var(--play-given)",
  done: "var(--play-done)",
  touch: "var(--play-touch)",
  wrong: "var(--play-wrong)",
  /** 押している所の強調は、引く線の色を背景に透かす。 */
  highlight:
    "color-mix(in srgb, var(--play-own-color) 55%, var(--play-ground-color))",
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
    ["×と背景", "mark", "ground", 2],
    ["押している所の強調と、背景・その上の×", "highlight", "ground", 1.7],
    ["使っていない点と背景", "dot", "ground", 1.7],
    ["引いた線・完成した輪の中と、背景・輪の中の数字", "own", "ground", 3],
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
});
