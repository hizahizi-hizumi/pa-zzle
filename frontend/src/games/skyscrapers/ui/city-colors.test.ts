import { cityColors } from "@/games/skyscrapers/ui/city-colors";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } = createPlayColorMeter(
  skyscrapersGroundDesign,
);

describe("cityColors", () => {
  const cases = [
    ["ビルの数字と屋上", "var(--play-touch)", "var(--play-own-color)", 4.5],
    [
      "並んだビルの数字と赤い屋上",
      "var(--play-touch)",
      "var(--play-wrong)",
      4.5,
    ],
    ["ビルの影と空き地", cityColors.shadow, "var(--play-ground-color)", 1.27],
    [
      "ビルの影と、選んだ行と列の空き地",
      cityColors.shadow,
      "var(--play-related)",
      1.27,
    ],
    ["ビルの影と、選んだマス", cityColors.shadow, "var(--play-selected)", 1.27],
    ["ビルの影と、見ている行の光", cityColors.shadow, cityColors.lamp, 1.27],
    ["外の数字と札", "var(--play-given)", "var(--play-touch)", 7],
    ["外の数字の札と地", "var(--play-touch)", "var(--play-ground-color)", 1.27],
    [
      "隠れたビルの数字と屋上",
      "var(--play-touch)",
      cityColors["hidden-roof"],
      3,
    ],
    [
      "隠れたビルの屋上とマス",
      cityColors["hidden-roof"],
      cityColors["hidden-lot"],
      1.27,
    ],
    [
      "隠れたビルの影とマス",
      cityColors["hidden-shadow"],
      cityColors["hidden-lot"],
      1.27,
    ],
    ["見ている外の数字と札", "var(--play-touch)", "var(--play-own-color)", 4.5],
    [
      "見ていて合った外の数字と札",
      cityColors["matched-sign-ink"],
      "var(--play-own-color)",
      3,
    ],
    [
      "見ている印と、合わない外の数字の赤い札",
      cityColors.lamp,
      "var(--play-wrong)",
      3,
    ],
    ["合わない外の数字と赤い札", "var(--play-touch)", "var(--play-wrong)", 4.5],
    ["メモと空き地", cityColors.memo, "var(--play-ground-color)", 4.5],
    [
      "メモと、選んだ行と列の空き地",
      cityColors.memo,
      "var(--play-related)",
      4.5,
    ],
    ["メモと、選んだマス", cityColors.memo, "var(--play-selected)", 4.5],
    ["メモと、見ている行の光", cityColors.memo, cityColors.lamp, 4.5],
    [
      "選んだマスと、見ている行の光",
      "var(--play-selected)",
      cityColors.lamp,
      1.27,
    ],
    [
      "選んだマスと、見ている行の隠れたビルのマス",
      "var(--play-selected)",
      cityColors["hidden-lot"],
      1.1,
    ],
    [
      "見ている行の光と、ほかの空き地",
      cityColors.lamp,
      "var(--play-ground-color)",
      1.27,
    ],
    [
      "見ている行の隠れたビルのマスと、ほかの空き地",
      cityColors["hidden-lot"],
      "var(--play-ground-color)",
      1.27,
    ],
    [
      "選んだ行と列の空き地と、ほかの空き地",
      "var(--play-related)",
      "var(--play-ground-color)",
      1.15,
    ],
    [
      "合った外の数字と、地の濃い側",
      cityColors["matched-ink"],
      "var(--play-ground-cut)",
      2.3,
    ],
    [
      "選んだマスと、選んだ行と列の空き地",
      "var(--play-selected)",
      "var(--play-related)",
      1.2,
    ],
  ] as const;

  test.each(cases)(
    "%s を見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});

test("境目の明るい側の隠れたビルのマスと、濃い側の空き地を見分けられること", () => {
  const ratio = getContrastRatioAcrossSplit(cityColors["hidden-lot"]);

  expect(ratio).toBeGreaterThanOrEqual(1.1);
});
