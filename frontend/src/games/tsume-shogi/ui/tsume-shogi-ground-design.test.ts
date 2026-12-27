import { tsumeShogiGroundDesign } from "@/games/tsume-shogi/ui/tsume-shogi-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

describe("tsumeShogiGroundDesign", () => {
  const { getContrastRatio, getContrastRatioAcrossSplit } =
    createPlayColorMeter(tsumeShogiGroundDesign);

  test("最後の手の升を、同じ側の何も無い升と見分けられること", () => {
    const ratio = getContrastRatio(
      "var(--play-related)",
      "var(--play-ground-color)",
    );

    expect(ratio).toBeGreaterThanOrEqual(1.27);
  });

  test("明るい側にある最後の手の升を、濃い側の何も無い升と見分けられること", () => {
    const ratio = getContrastRatioAcrossSplit(
      "var(--play-related)",
      "var(--play-ground-color)",
    );

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });

  test("背景に直に書く誤王手の字を、背景の濃い側でも読めること", () => {
    const ratio = getContrastRatio(
      "var(--play-wrong)",
      "var(--play-ground-cut)",
    );

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
