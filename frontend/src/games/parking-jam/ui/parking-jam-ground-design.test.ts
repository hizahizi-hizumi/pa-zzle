import { parkingJamGroundDesign } from "@/games/parking-jam/ui/parking-jam-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(parkingJamGroundDesign);

const colors = {
  ground: "var(--play-ground-color)",
  wall: "var(--play-wall)",
  touch: "var(--play-touch)",
  own: "var(--play-own-color)",
  line: "var(--play-line-color)",
  mark: "var(--play-rule-strong)",
  wrong: "var(--play-wrong)",
} as const;

describe("parkingJamGroundDesign", () => {
  test.each([
    ["壁・柱と背景", "wall", "ground", 2.6],
    ["車と背景", "touch", "ground", 1.27],
    ["車とその窓", "own", "touch", 6],
    ["向きのボタンとその矢印", "touch", "line", 7],
    ["マスの角の十字と背景", "mark", "ground", 2.5],
    ["ぶつかった壁と背景", "wrong", "ground", 3],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = meter.getContrastRatio(
        colors[foreground],
        colors[background],
      );

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("境目の明るい側の車を、濃い側の背景と見分けられること", () => {
    const ratio = meter.getContrastRatioAcrossSplit(
      colors.touch,
      colors.ground,
    );

    expect(ratio).toBeGreaterThanOrEqual(1.4);
  });
});
