import { matchstickColors } from "@/games/matchstick/ui/matchstick-colors";
import { matchstickGroundDesign } from "@/games/matchstick/ui/matchstick-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

describe("matchstickGroundDesign", () => {
  const { getContrastRatio, getContrastRatioAcrossSplit } =
    createPlayColorMeter(matchstickGroundDesign);
  const touch = "var(--play-touch)";
  const head = "var(--play-line-color)";
  const movedOutline = "var(--play-own-color)";
  const { flame } = matchstickColors;

  const stickCases = [
    ["棒の面", touch, 1.9],
    ["動かした棒の輪郭", movedOutline, 3],
    ["棒の頭", head, 3],
  ] as const;

  test.each(stickCases)(
    "%sを、斜めの境目のどちら側の背景とも見分けられること",
    (_, color, minimumRatio) => {
      const weakest = Math.min(
        getContrastRatio(color, "var(--play-ground-color)"),
        getContrastRatioAcrossSplit(color),
      );

      expect(weakest).toBeGreaterThanOrEqual(minimumRatio);
    },
  );

  const neighborCases = [
    ["動かした棒の輪郭と面", movedOutline, touch, 4.5],
    ["火の外側と内側", flame, touch, 3],
  ] as const;

  test.each(neighborCases)(
    "%sを、明るさの差で見分けられること",
    (_, color, neighbor, minimumRatio) => {
      const ratio = getContrastRatio(color, neighbor);

      expect(ratio).toBeGreaterThanOrEqual(minimumRatio);
    },
  );
});
