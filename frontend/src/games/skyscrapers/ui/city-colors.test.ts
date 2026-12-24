import {
  cityColors,
  getBuildingColors,
} from "@/games/skyscrapers/ui/city-colors";

function readChannels(color: string): number[] {
  return [1, 3, 5].map((start) =>
    Number.parseInt(color.slice(start, start + 2), 16),
  );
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
    ["いちばん低い屋上の数字と屋上", "roof-ink", "low-roof", 7],
    ["いちばん高い屋上の数字と屋上", "roof-ink", "tall-roof", 7],
    ["見えるビルの数字と屋上", "roof-ink", "visible-roof", 7],
    ["完成したビルの数字と屋上", "roof-ink", "completed-roof", 7],
    ["並んだビルの数字と赤い屋上", "duplicated-ink", "duplicated-roof", 4.5],
    ["見えるビルの壁と屋上", "visible-roof", "visible-wall", 1.5],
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
    [
      "選んだ枠と、選んだ行と列の空き地",
      "selection",
      "lot-on-selected-line",
      3,
    ],
    ["選んだ枠と、見ている行の光", "selection", "lamp", 3],
    ["見えるビルの壁と、赤い屋上", "visible-wall", "duplicated-roof", 2.5],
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

describe("getBuildingColors", () => {
  test("高いビルほど壁を濃くすること", () => {
    const luminances = [1, 2, 3, 4, 5, 6, 7].map((height) =>
      getRelativeLuminance(getBuildingColors((height - 1) / 6).wall),
    );

    expect(luminances).toEqual(
      luminances.toSorted((left, right) => right - left),
    );
    expect(new Set(luminances).size).toBe(luminances.length);
  });
});
