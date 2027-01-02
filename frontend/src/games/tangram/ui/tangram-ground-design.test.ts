import { tangramGroundDesign } from "@/games/tangram/ui/tangram-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } =
  createPlayColorMeter(tangramGroundDesign);

const piece = "var(--play-own-color)";
const silhouette = "var(--play-recess)";
const ground = "var(--play-ground-color)";
/** 運んでいるピースは、下の色が半分透ける。 */
const carriedOverSilhouette = `color-mix(in oklab, ${piece} 50%, ${silhouette})`;
const carriedOverGround = `color-mix(in oklab, ${piece} 50%, ${ground})`;

describe("盤面の色", () => {
  const cases = [
    ["ピースと影", piece, silhouette, 3],
    ["手元のピースと背景の濃い側", piece, "var(--play-ground-cut)", 3],
    ["影と背景", silhouette, ground, 1.27],
    ["落ちる先と、影の上で運んでいるピース", piece, carriedOverSilhouette, 1.6],
    [
      "透けて見える影と背景の境目",
      carriedOverSilhouette,
      carriedOverGround,
      1.15,
    ],
    [
      "つかえた縁と、その下に敷く線",
      "var(--play-wrong)",
      "var(--play-touch)",
      3,
    ],
    ["下に敷く線とピース", "var(--play-touch)", piece, 3],
    ["運んでいるピースの輪郭と影", "var(--play-touch)", silhouette, 1.5],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("明るい側の影と、濃い側の背景を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(silhouette);

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});
