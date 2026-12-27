import { playPalette } from "@/components/play-palette";
import { createPlayColorMeter } from "@/testing/play-colors";

const colors = Object.entries(playPalette).flatMap(([hue, tones]) =>
  Object.entries(tones).map(
    ([tone, design]) => [`${hue}.${tone}`, design] as const,
  ),
);

describe("playPalette", () => {
  test.each(colors)(
    "%s で、遊ぶ人が入れた物を背景と見分けられること",
    (_, design) => {
      const { getContrastRatio } = createPlayColorMeter(design);

      const ratio = getContrastRatio(design.ownColor, design.groundColor);

      expect(ratio).toBeGreaterThanOrEqual(3);
    },
  );

  test.each(colors)(
    "%s で、線の色の面に載せた白い字を読めること",
    (_, design) => {
      const { getContrastRatio } = createPlayColorMeter(design);

      const ratio = getContrastRatio("var(--play-touch)", design.lineColor);

      expect(ratio).toBeGreaterThanOrEqual(4.5);
    },
  );

  test.each(colors)("%s で、白い面を背景と見分けられること", (_, design) => {
    const { getContrastRatio } = createPlayColorMeter(design);

    const ratio = getContrastRatio("var(--play-touch)", design.groundColor);

    expect(ratio).toBeGreaterThanOrEqual(1.27);
  });
});
