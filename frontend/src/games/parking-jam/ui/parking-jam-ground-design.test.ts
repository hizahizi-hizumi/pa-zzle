import { parkingJamGroundDesign } from "@/games/parking-jam/ui/parking-jam-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(parkingJamGroundDesign);

const colors = {
  ground: "var(--play-ground-color)",
  wall: "var(--play-wall)",
  touch: "var(--play-touch)",
  own: "var(--play-own-color)",
  line: "var(--play-line-color)",
  related: "var(--play-related)",
  mark: "var(--play-rule-strong)",
  wrong: "var(--play-wrong)",
} as const;

describe("parkingJamGroundDesign", () => {
  test.each([
    ["壁・柱と背景", "wall", "ground", 2.6],
    ["車と背景", "touch", "ground", 1.7],
    ["車とその窓", "own", "touch", 6],
    ["向きのボタンとその矢印", "touch", "line", 7],
    ["マスの角の十字と背景", "mark", "ground", 2.5],
    ["ぶつかった壁と背景", "wrong", "ground", 3],
    ["同じ列の面と背景", "related", "ground", 1.27],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      expect(
        meter.getContrastRatio(colors[foreground], colors[background]),
      ).toBeGreaterThanOrEqual(minimum);
    },
  );

  test.each([
    ["車", "touch", 1.4],
    ["同じ列の面", "related", 1.1],
  ] as const)(
    "境目の明るい側の%sを、濃い側の背景と見分けられること",
    (_, face, minimum) => {
      expect(
        meter.getContrastRatioAcrossSplit(colors[face], colors.ground),
      ).toBeGreaterThanOrEqual(minimum);
    },
  );
});
