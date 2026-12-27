import { WRONG_ON_SELECTED_COLOR } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

describe("fukumenzanGroundDesign", () => {
  const { getContrastRatio, getContrastRatioAcrossSplit } =
    createPlayColorMeter(fukumenzanGroundDesign);

  test("問題の文字と入れた数字を、明るさの差で見分けられること", () => {
    const ratio = getContrastRatio(
      "var(--play-own-color)",
      "var(--play-given)",
    );

    expect(ratio).toBeGreaterThanOrEqual(1.9);
  });

  test.each([
    ["入れた数字", "var(--play-own-color)", 3],
    ["足し算が合わない桁の数字", "var(--play-wrong)", 3],
    ["候補の数字", "var(--play-memo)", 4],
  ])("%sを、背景の濃い側でも読めること", (_, color, minimumRatio) => {
    const ratio = getContrastRatio(color, "var(--play-ground-cut)");

    expect(ratio).toBeGreaterThanOrEqual(minimumRatio);
  });

  test.each([
    ["入れた数字", "var(--play-own-on-selected)", 3],
    ["候補の数字", "var(--play-memo)", 4],
    ["足し算が合わない桁の数字", WRONG_ON_SELECTED_COLOR, 3],
  ])("%sを、選んだマスの面の上でも読めること", (_, color, minimumRatio) => {
    const ratio = getContrastRatio(color, "var(--play-selected)");

    expect(ratio).toBeGreaterThanOrEqual(minimumRatio);
  });

  test("明るい側で選んだマスを、濃い側の背景と見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(
      "var(--play-selected)",
      "var(--play-ground-color)",
    );

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});
