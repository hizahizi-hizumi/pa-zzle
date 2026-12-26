import {
  cityColors,
  getBuildingColors,
} from "@/games/skyscrapers/ui/city-colors";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(skyscrapersGroundDesign);

describe("cityColors", () => {
  const cases = [
    [
      "いちばん低い屋上の数字と屋上",
      cityColors["roof-ink"],
      cityColors["low-roof"],
      7,
    ],
    [
      "いちばん高い屋上の数字と屋上",
      cityColors["roof-ink"],
      cityColors["tall-roof"],
      7,
    ],
    [
      "見えるビルの数字と屋上",
      cityColors["roof-ink"],
      cityColors["visible-roof"],
      7,
    ],
    [
      "完成したビルの数字と屋上",
      cityColors["roof-ink"],
      cityColors["completed-roof"],
      7,
    ],
    [
      "並んだビルの数字と赤い屋上",
      cityColors["duplicated-ink"],
      cityColors["duplicated-roof"],
      4.5,
    ],
    [
      "見えるビルの壁と屋上",
      cityColors["visible-roof"],
      cityColors["visible-wall"],
      1.5,
    ],
    ["外の数字と札", "var(--play-given)", "var(--play-touch)", 7],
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
      "メモと、見ている行の光の中の選んだマス",
      cityColors.memo,
      cityColors["selected-lamp"],
      4.5,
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
      3,
    ],
    [
      "選んだマスと、選んだ行と列の空き地",
      "var(--play-selected)",
      "var(--play-related)",
      1.2,
    ],
    [
      "見ている行の光の中の選んだマスと、光",
      cityColors["selected-lamp"],
      cityColors.lamp,
      1.2,
    ],
    [
      "見えるビルの壁と、赤い屋上",
      cityColors["visible-wall"],
      cityColors["duplicated-roof"],
      2.5,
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

describe("getBuildingColors", () => {
  test("高いビルほど壁を濃くすること", () => {
    const brightnesses = [1, 2, 3, 4, 5, 6, 7].map((height) =>
      getContrastRatio(getBuildingColors((height - 1) / 6).wall, "black"),
    );

    expect(brightnesses).toEqual(
      brightnesses.toSorted((left, right) => right - left),
    );
    expect(new Set(brightnesses).size).toBe(brightnesses.length);
  });
});
