import { iceFloorMazeGroundDesign } from "@/games/ice-floor-maze/ui/ice-floor-maze-ground-design";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(iceFloorMazeGroundDesign);

const colors = {
  ...iceFloorMazeTone,
  ground: "var(--play-ground-color)",
  line: "var(--play-line-color)",
} as const;

describe("iceFloorMazeTone", () => {
  test.each([
    ["壁の線と背景", "line", "ground", 3],
    ["壁の線と氷", "line", "ice", 3],
    ["岩と氷", "rock", "ice", 2],
    ["岩と床", "rock", "floor", 1.8],
    ["床の斜線と床", "floorTread", "floor", 3],
    ["薄い氷と氷", "thinIce", "ice", 1.35],
    ["もろい岩と氷", "brittleRock", "ice", 1.7],
    ["雪山と氷", "snowMound", "ice", 1.6],
    ["水面と薄い氷", "water", "thinIce", 2.5],
    ["ゴールと氷", "goal", "ice", 7],
    ["駒と氷", "piece", "ice", 4.5],
    ["滑った跡と氷", "trail", "ice", 1.8],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      expect(
        meter.getContrastRatio(colors[foreground], colors[background]),
      ).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("境目の明るい側の岩を、濃い側の床と見分けられること", () => {
    expect(
      meter.getContrastRatioAcrossSplit(colors.rock, colors.floor),
    ).toBeGreaterThanOrEqual(1.5);
  });
});
