import { fleetPuzzleGroundDesign } from "@/games/fleet-puzzle/ui/fleet-puzzle-ground-design";
import { seaColors } from "@/games/fleet-puzzle/ui/sea-colors";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } = createPlayColorMeter(
  fleetPuzzleGroundDesign,
);

const { ship } = seaColors;
const blank = "var(--play-ground-color)";

describe("seaColors", () => {
  const cases = [
    ["海と空白", seaColors.water, blank, 1.5],
    ["海の点と海", seaColors.mark, seaColors.water, 2],
    ["最初から見えている船のマスと空白", seaColors["given-ship"], blank, 1.27],
    [
      "最初から見えている船のマスと海",
      seaColors["given-ship"],
      seaColors.water,
      2,
    ],
    [
      "最初から見えている海と、自分で付けた海",
      seaColors["given-water"],
      seaColors.water,
      1.27,
    ],
    [
      "海の点と、最初から見えている海",
      seaColors.mark,
      seaColors["given-water"],
      2,
    ],
    ["船と海", ship, seaColors.water, 3],
    ["船と、最初から見えている船のマス", ship, seaColors["given-ship"], 4.5],
    [
      "決まりに反した船の、赤い縁の内側の白い線と船",
      "var(--play-touch)",
      ship,
      4.5,
    ],
    [
      "決まりに反した船の、赤い縁と白い線",
      "var(--play-wrong)",
      "var(--play-touch)",
      4.5,
    ],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("境目の明るい側の海と、濃い側の空白を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(seaColors.water, blank);

    expect(ratio).toBeGreaterThanOrEqual(1.27);
  });

  test("境目の明るい側の最初から見えている海と、濃い側の自分で付けた海を見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(
      seaColors["given-water"],
      seaColors.water,
    );

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});
