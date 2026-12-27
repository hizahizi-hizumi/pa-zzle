import { landingShadowColor } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleLandingShadow";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } = createPlayColorMeter(
  packingPuzzleGroundDesign,
);

const piece = "var(--play-own-color)";
const floor = "var(--play-recess)";
const ground = "var(--play-ground-color)";

describe("盤面の色", () => {
  const cases = [
    ["ピースと枠の底", piece, floor, 2.5],
    ["手元のピースと背景の濃い側", piece, "var(--play-ground-cut)", 3],
    ["枠の底と背景", floor, ground, 1.27],
    ["着く所の影と枠の底", landingShadowColor, floor, 1.5],
    ["マスの区切りと枠の底", "var(--play-rule)", floor, 1.5],
    ["つかえたマスの縁とピース", "var(--play-touch)", piece, 3],
    ["完成して照らしたピースと枠の底", "var(--play-touch)", floor, 1.8],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("明るい側の枠の底と、濃い側の背景を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(floor, ground);

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});
