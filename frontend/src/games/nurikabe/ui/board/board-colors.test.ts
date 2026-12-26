import { closedGardenColor } from "@/games/nurikabe/ui/board/board-colors";
import { nurikabeGroundDesign } from "@/games/nurikabe/ui/nurikabe-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getColorDistance, getContrastRatio, getContrastRatioAcrossSplit } =
  createPlayColorMeter(nurikabeGroundDesign);

const wall = "var(--play-own-color)";
const violation = "var(--play-wrong)";
const ground = "var(--play-ground-color)";
const groundCut = "var(--play-ground-cut)";

describe("盤面の色", () => {
  const cases = [
    ["赤い壁・庭と背景の濃い側", violation, groundCut, 3],
    ["赤い壁と、範囲を囲む線", "var(--play-touch)", violation, 4.5],
    ["囲み終えた庭と空白", closedGardenColor, ground, 1.27],
    ["囲み終えた庭と壁", wall, closedGardenColor, 3],
    ["囲み終えた庭の数字と庭", "var(--play-done)", closedGardenColor, 2.3],
    ["完成して照らした庭と壁", wall, "var(--play-touch)", 4.5],
    ["壁と背景の濃い側", wall, groundCut, 4.5],
    ["庭の印と背景の濃い側", "var(--play-mark)", groundCut, 3],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("明るい側の囲み終えた庭と、濃い側の空白を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(closedGardenColor, ground);

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });

  test("赤い壁とほかの壁を、色みで見分けられること", () => {
    const distance = getColorDistance(violation, wall);

    expect(distance).toBeGreaterThanOrEqual(0.1);
  });
});
