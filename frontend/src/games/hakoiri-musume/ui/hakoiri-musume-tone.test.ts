import { hakoiriMusumeGroundDesign } from "@/games/hakoiri-musume/ui/hakoiri-musume-ground-design";
import { targetPieceColors } from "@/games/hakoiri-musume/ui/hakoiri-musume-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(hakoiriMusumeGroundDesign);

const colors = {
  ground: "var(--play-ground-color)",
  recess: "var(--play-recess)",
  line: "var(--play-line-color)",
  wall: "var(--play-wall)",
  touch: "var(--play-touch)",
  given: "var(--play-given)",
  elder: targetPieceColors[0],
  younger: targetPieceColors[1],
} as const;

describe("箱入り娘の色", () => {
  test.each([
    ["箱の縁と背景", "line", "ground", 2],
    ["箱の縁と底", "line", "recess", 1.7],
    ["箱の中の壁と底", "wall", "recess", 1.7],
    ["箱の底と背景", "recess", "ground", 1.27],
    ["駒と箱の底", "touch", "recess", 2],
    ["姉の駒と、その字", "touch", "elder", 4.5],
    ["妹の駒と、その字", "touch", "younger", 4.5],
    ["姉の出口の縁と箱の底", "elder", "recess", 2.5],
    ["妹の出口の縁と背景", "younger", "ground", 3],
    ["出口に置く字と箱の底", "given", "recess", 4.5],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      expect(
        meter.getContrastRatio(colors[foreground], colors[background]),
      ).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("境目の明るい側の箱の底を、濃い側の背景と見分けられること", () => {
    expect(
      meter.getContrastRatioAcrossSplit(colors.recess, colors.ground),
    ).toBeGreaterThanOrEqual(1.1);
  });

  test("姉と妹の駒を、濃さで見分けられること", () => {
    expect(
      meter.getContrastRatio(colors.younger, colors.elder),
    ).toBeGreaterThanOrEqual(1.6);
    expect(
      meter.getColorDistance(colors.younger, colors.elder),
    ).toBeGreaterThanOrEqual(0.14);
  });
});
