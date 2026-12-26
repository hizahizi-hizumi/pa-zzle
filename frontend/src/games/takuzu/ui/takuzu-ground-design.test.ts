import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

describe("takuzuGroundDesign", () => {
  const { getContrastRatio } = createPlayColorMeter(takuzuGroundDesign);

  test("最初からある数字と入れた数字を、色の濃さで見分けられること", () => {
    const ratio = getContrastRatio(
      "var(--play-own-color)",
      "var(--play-given)",
    );

    expect(ratio).toBeGreaterThanOrEqual(1.8);
  });

  test.each([
    ["入れた数字", "var(--play-own-color)", 4],
    ["赤くした最初からある数字", "var(--play-wrong)", 3],
    ["空いたマスの下線", "var(--play-rule-strong)", 2.5],
  ])("%sを、背景の濃い側でも見分けられること", (_, color, minimumRatio) => {
    const ratio = getContrastRatio(color, "var(--play-ground-cut)");

    expect(ratio).toBeGreaterThanOrEqual(minimumRatio);
  });

  test("キーボードで選んだマスの上でも、入れた数字を読めること", () => {
    const ratio = getContrastRatio(
      "var(--play-own-on-selected)",
      "var(--play-selected)",
    );

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
