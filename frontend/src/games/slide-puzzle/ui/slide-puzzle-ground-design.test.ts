import { slidePuzzleGroundDesign } from "@/games/slide-puzzle/ui/slide-puzzle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const meter = createPlayColorMeter(slidePuzzleGroundDesign);

describe("slidePuzzleGroundDesign", () => {
  test.each([
    ["空白の底と背景", "var(--play-recess)", "var(--play-ground-color)", 1.27],
    ["タイルと背景", "var(--play-touch)", "var(--play-ground-color)", 1.27],
    ["タイルと空白の底", "var(--play-touch)", "var(--play-recess)", 2],
    ["閉じた円とタイル", "var(--play-own-color)", "var(--play-touch)", 4.5],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      expect(
        meter.getContrastRatio(foreground, background),
      ).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("境目の明るい側の空白の底を、濃い側の背景と見分けられること", () => {
    expect(
      meter.getContrastRatioAcrossSplit(
        "var(--play-recess)",
        "var(--play-ground-color)",
      ),
    ).toBeGreaterThanOrEqual(1.1);
  });
});
