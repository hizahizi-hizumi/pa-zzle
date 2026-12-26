import {
  blueprintColorStyle,
  blueprintColors,
} from "@/games/light-up/ui/blueprint-colors";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(lightUpGroundDesign);

const colors = {
  ...blueprintColors,
  wall: "var(--play-ground-color)",
  "wall-cut": "var(--play-ground-cut)",
  clue: "var(--play-given)",
  "exact-clue": "var(--play-done)",
  "on-violation": "var(--play-touch)",
  violation: "var(--play-wrong)",
  camera: "var(--play-own-color)",
} as const;

describe("blueprintColors", () => {
  const cases = [
    ["映っている床と死角", "covered-floor", "blind-floor", 2.5],
    ["壁の線と死角", "wall-line", "blind-floor", 3],
    ["壁と映っている床", "wall", "covered-floor", 1.4],
    ["壁の線と壁", "wall-line", "wall", 1.7],
    ["壁の数字と壁", "clue", "wall-cut", 6.5],
    ["ちょうどの数字と壁", "exact-clue", "wall-cut", 2.3],
    ["多すぎる数字の赤と壁", "violation", "wall-cut", 3],
    [
      "映り合うカメラ・多すぎる数字と、その赤い面",
      "on-violation",
      "violation",
      4.5,
    ],
    ["カメラと映っている床", "camera", "covered-floor", 4.5],
    ["完成した壁の線と床", "completed-wall-line", "completed-floor", 4.5],
    ["完成した壁の線と壁", "completed-wall-line", "wall", 3],
    ["完成した床と、映っている床", "completed-floor", "covered-floor", 1.15],
    ["死角の印と死角", "mark-blind", "blind-floor", 3],
    ["映っている床の印と映っている床", "mark-covered", "covered-floor", 4.5],
    ["押した死角と死角", "press", "blind-floor", 1.3],
    ["押した映っている床と映っている床", "press-covered", "covered-floor", 1.3],
  ] as const;

  test.each(cases)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(colors[foreground], colors[background]);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});

describe("blueprintColorStyle", () => {
  test("表のすべての色を、--blueprint- で始まる CSS 変数として持たせること", () => {
    const names = Object.keys(blueprintColorStyle);

    expect(names).toEqual(
      Object.keys(blueprintColors).map((name) => `--blueprint-${name}`),
    );
  });
});
