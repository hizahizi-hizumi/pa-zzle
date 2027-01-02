import { matchstickColors } from "@/games/matchstick/ui/matchstick-colors";
import { matchstickGroundDesign } from "@/games/matchstick/ui/matchstick-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

describe("matchstickGroundDesign", () => {
  const { getContrastRatio } = createPlayColorMeter(matchstickGroundDesign);
  const touch = "var(--play-touch)";
  const head = "var(--play-line-color)";
  const { movedStick, flame } = matchstickColors;
  const grounds = ["var(--play-ground-color)", "var(--play-ground-cut)"];

  const stickCases = [
    ["最初からある棒", touch, 1.9],
    ["動かした棒", movedStick, 1.9],
    ["棒の頭", head, 3],
  ] as const;

  test.each(stickCases)(
    "%sを、斜めの境目のどちら側の背景とも見分けられること",
    (_, color, minimumRatio) => {
      const weakest = Math.min(
        ...grounds.map((ground) => getContrastRatio(color, ground)),
      );

      expect(weakest).toBeGreaterThanOrEqual(minimumRatio);
    },
  );

  const neighborCases = [
    ["動かした棒と最初からある棒", movedStick, touch, 3],
    ["動かした棒とその頭", movedStick, head, 1.5],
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
