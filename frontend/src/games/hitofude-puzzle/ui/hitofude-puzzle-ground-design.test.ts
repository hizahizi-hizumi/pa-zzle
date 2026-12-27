import { hitofudePuzzleVisitedClassName } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

/** `fill-play-own/22` の濃さを読む。 */
const visitedShare = Number(
  /^fill-play-own\/(\d+)$/.exec(hitofudePuzzleVisitedClassName)?.[1],
);

const colors = {
  ground: "var(--play-ground-color)",
  visited: `color-mix(in oklab, var(--play-own-color) ${visitedShare}%, var(--play-ground-color))`,
  hole: "var(--play-recess)",
  route: "var(--play-own-color)",
  touch: "var(--play-touch)",
} as const;

type ColorName = keyof typeof colors;

const meter = createPlayColorMeter(hitofudePuzzleGroundDesign);

describe("hitofudePuzzleGroundDesign", () => {
  test.each([
    ["通ったマスとまだのマス", "visited", "ground", 1.27],
    ["穴とまだのマス", "hole", "ground", 1.27],
    ["道とまだのマス", "route", "ground", 3],
    ["道と通ったマス", "route", "visited", 2.4],
    ["先端の丸と、その縁の線", "touch", "route", 4.5],
  ] as const satisfies readonly (readonly [
    string,
    ColorName,
    ColorName,
    number,
  ])[])("%s を、輝度比で見分けられること", (_, one, other, minimum) => {
    const ratio = meter.getContrastRatio(colors[one], colors[other]);

    expect(ratio).toBeGreaterThanOrEqual(minimum);
  });

  test("境目の明るい側で通ったマスを、濃い側のまだのマスと見分けられること", () => {
    const ratio = meter.getContrastRatioAcrossSplit(
      colors.visited,
      colors.ground,
    );

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});
