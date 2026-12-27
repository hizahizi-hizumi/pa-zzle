import { iceFloorMazeGroundDesign } from "@/games/ice-floor-maze/ui/ice-floor-maze-ground-design";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(iceFloorMazeGroundDesign);

const colors = {
  ...iceFloorMazeTone,
  ground: "var(--play-ground-color)",
  "ground-cut": "var(--play-ground-cut)",
} as const;

describe("iceFloorMazeTone", () => {
  test.each([
    ["岩と背景", "stopper", "ground", 4.5],
    ["岩と駒", "stopper", "piece", 4.5],
    ["床の斜線と背景", "floorTread", "ground", 3],
    ["薄い氷と背景", "thinIce", "ground", 1.27],
    ["薄い氷と濃い側の背景", "thinIce", "ground-cut", 1.1],
    ["薄い氷とひび", "thinIceCrack", "thinIce", 1.5],
    ["岩のかけらと背景", "rubble", "ground", 2],
    ["水面と薄い氷", "water", "thinIce", 1.5],
    ["岩と水面", "stopper", "water", 2],
    ["ゴールと背景", "goal", "ground", 4.5],
    ["駒の点と駒", "pieceCenter", "piece", 4.5],
    ["滑った跡と背景", "trail", "ground", 1.8],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      expect(
        meter.getContrastRatio(colors[foreground], colors[background]),
      ).toBeGreaterThanOrEqual(minimum);
    },
  );
});
