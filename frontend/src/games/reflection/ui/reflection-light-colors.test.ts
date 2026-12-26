import { reflectionGroundDesign } from "@/games/reflection/ui/reflection-ground-design";
import { reflectionLightColors } from "@/games/reflection/ui/reflection-light-colors";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } = createPlayColorMeter(
  reflectionGroundDesign,
);

const ground = "var(--play-ground-color)";

describe("reflectionLightColors", () => {
  test.each([
    ["1回通ったマスと背景", "passed", ground, 1.27],
    [
      "2回通ったマスと1回通ったマス",
      "passed-again",
      reflectionLightColors.passed,
      1.2,
    ],
  ] as const)("%sを、輝度比で見分けられること", (_, name, base, minimum) => {
    const ratio = getContrastRatio(reflectionLightColors[name], base);

    expect(ratio).toBeGreaterThanOrEqual(minimum);
  });

  test("斜めの境目の濃い側で光が通ったマスを、明るい側の背景と見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(
      ground,
      reflectionLightColors.passed,
    );

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });

  test("光の線を、灯ったマスの上で見分けられること", () => {
    const ratios = Object.values(reflectionLightColors).map((color) =>
      getContrastRatio("var(--play-own-color)", color),
    );

    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(3);
  });
});
