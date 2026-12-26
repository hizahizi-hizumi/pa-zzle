import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } =
  createPlayColorMeter(tentsGroundDesign);

const tentCloth = "var(--play-touch)";
const tentEdge = "var(--play-own-color)";
const tree = "var(--play-fixed)";
const ground = "var(--play-ground-color)";
const groundCut = "var(--play-ground-cut)";
const closedCell = "var(--play-related)";
const violation = "var(--play-wrong)";

describe("盤面の色", () => {
  const cases = [
    ["外の数字と背景", "var(--play-given)", ground, 7],
    ["多すぎる外の数字と赤い丸", "var(--play-touch)", violation, 4.5],
    ["張れないと決まったマスと空き地", closedCell, ground, 1.27],
    ["木とそのマス", tree, closedCell, 3],
    ["テントの布と縁", tentCloth, tentEdge, 4.5],
    ["テントの縁と背景の濃い側", tentEdge, groundCut, 4.5],
    ["テントの布と木", tentCloth, tree, 4.5],
    ["組の面と、張れないと決まったマス", "var(--play-touch)", closedCell, 1.5],
    ["赤いマスと、その上のテント・木", "var(--play-touch)", violation, 4.5],
    ["赤いマスと、張れないと決まったマス", violation, closedCell, 2],
    ["張らない印とそのマス", "var(--play-mark)", closedCell, 3],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("境目の明るい側の張れないマスと、濃い側の空き地を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(closedCell, ground);

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});
