import { pegSolitaireGroundDesign } from "@/games/peg-solitaire/ui/peg-solitaire-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(pegSolitaireGroundDesign);

const colors = {
  ground: "var(--play-ground-color)",
  recess: "var(--play-recess)",
  stuckPeg: "var(--play-wall)",
  peg: "var(--play-touch)",
} as const;

describe("ペグソリティアの色", () => {
  test.each([
    ["行き詰まったペグと穴の底", "stuckPeg", "recess", 1.7],
    ["行き詰まったペグと、境目の明るい側の背景", "stuckPeg", "ground", 2],
    ["行き詰まったペグと、跳べるときのペグ", "stuckPeg", "peg", 3],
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

  test("行き詰まったペグを、境目の濃い側の背景と見分けられること", () => {
    const ratio = meter.getContrastRatioAcrossSplit(colors.stuckPeg);

    expect(ratio).toBeGreaterThanOrEqual(1.7);
  });
});
