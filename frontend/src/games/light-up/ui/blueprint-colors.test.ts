import {
  blueprintColorStyle,
  blueprintColors,
} from "@/games/light-up/ui/blueprint-colors";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } =
  createPlayColorMeter(lightUpGroundDesign);

const colors = {
  ...blueprintColors,
  "blind-floor": "var(--play-ground-color)",
  "blind-floor-cut": "var(--play-ground-cut)",
  wall: "var(--play-fixed)",
  clue: "var(--play-touch)",
  "on-violation": "var(--play-touch)",
  violation: "var(--play-wrong)",
  camera: "var(--play-own-color)",
  mark: "var(--play-mark)",
  "wall-focus": "var(--play-touch)",
  "floor-focus": "var(--play-line-color)",
} as const;

describe("blueprintColors", () => {
  const cases = [
    ["映っている床と死角", "covered-floor", "blind-floor", 1.4],
    ["壁と死角", "wall", "blind-floor", 4.5],
    ["壁と映っている床", "wall", "covered-floor", 4.5],
    ["並んだ壁の区切りと壁", "wall-rule", "wall", 3],
    ["壁の数字と壁", "clue", "wall", 6.5],
    ["ちょうどの数字と壁", "exact-clue", "wall", 3.5],
    ["まだの数字と、ちょうどの数字", "clue", "exact-clue", 3],
    [
      "映り合うカメラ・多すぎる数字と、その赤い面",
      "on-violation",
      "violation",
      4.5,
    ],
    ["カメラと映っている床", "camera", "covered-floor", 4.5],
    ["完成した床と、映っている床", "completed-floor", "covered-floor", 1.15],
    ["死角の印と死角", "mark", "blind-floor-cut", 3],
    ["映っている床の印と映っている床", "mark", "covered-floor", 4.5],
    ["押した死角と死角", "press", "blind-floor", 1.27],
    ["押した映っている床と映っている床", "press", "covered-floor", 1.27],
    ["壁のフォーカスの線と壁", "wall-focus", "wall", 4.5],
    ["死角のフォーカスの線と死角", "floor-focus", "blind-floor", 4.5],
  ] as const;

  test.each(cases)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(colors[foreground], colors[background]);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("斜めの境目の濃い側の映っている床と、明るい側の死角を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(
      colors["blind-floor"],
      colors["covered-floor"],
    );

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});

describe("blueprintColorStyle", () => {
  test("表のすべての色を、--blueprint- で始まる CSS 変数として持たせること", () => {
    const names = Object.keys(blueprintColorStyle);

    expect(names).toEqual(
      Object.keys(blueprintColors).map((name) => `--blueprint-${name}`),
    );
  });
});
