import { cityColors, getWallColor } from "@/games/skyscrapers/ui/city-colors";

function readChannels(color: string): number[] {
  return color.startsWith("#")
    ? [1, 3, 5].map((start) =>
        Number.parseInt(color.slice(start, start + 2), 16),
      )
    : (color.match(/\d+/g) ?? []).map(Number);
}

/** WCAG の相対輝度。 */
function getRelativeLuminance(color: string): number {
  const [red, green, blue] = readChannels(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function getContrastRatio(foreground: string, background: string): number {
  const luminances = [foreground, background].map(getRelativeLuminance);
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

describe("cityColors", () => {
  const cases = [
    ["屋上の数字と屋上", "roof-ink", "roof", 7],
    ["光る屋上の数字と屋上", "roof-ink", "lit-roof", 7],
    ["並んだビルの数字と赤い屋上", "duplicated-ink", "duplicated-roof", 4.5],
    ["外の数字と札", "sign-ink", "sign", 7],
    ["見ている外の数字と札", "sign-ink", "viewed-sign", 7],
    ["見ていて合った外の数字と札", "matched-ink", "viewed-sign", 3],
    [
      "見ている印と、合わない外の数字の赤い札",
      "viewed-sign",
      "unmatched-sign",
      3,
    ],
    ["合わない外の数字と赤い札", "unmatched-ink", "unmatched-sign", 4.5],
    ["メモと空き地", "memo", "lot", 4.5],
    ["選んだ枠と、選んだ行と列の空き地", "selection", "lot-aligned", 2.5],
    ["ともった窓と、いちばん濃い窓", "lit-window", "window", 4.5],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(
        cityColors[foreground],
        cityColors[background],
      );

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});

describe("getWallColor", () => {
  test("高いビルほど壁を濃くすること", () => {
    const luminances = [1, 2, 3, 4, 5, 6, 7].map((height) =>
      getRelativeLuminance(getWallColor(7, height)),
    );

    expect(luminances).toEqual(
      luminances.toSorted((left, right) => right - left),
    );
    expect(new Set(luminances).size).toBe(luminances.length);
  });
});
