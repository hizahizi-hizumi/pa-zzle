import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";
import {
  PROVISIONAL_INK_COLOR,
  UNREACHED_TARGET_COLOR,
} from "@/games/make-24/ui/make-24-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

describe("make24GroundDesign", () => {
  const { getContrastRatio } = createPlayColorMeter(make24GroundDesign);

  test.each([
    ["24になる前の目標", UNREACHED_TARGET_COLOR],
    ["補って見せる閉じかっこ", PROVISIONAL_INK_COLOR],
    ["直す所の字", "var(--play-wrong)"],
  ])("%sを、背景の濃い側でも読めること", (_, color) => {
    const ratio = getContrastRatio(color, "var(--play-ground-cut)");

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
