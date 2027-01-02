import { TSUME_REVERSI_BLACK_STONE_COLOR } from "@/games/tsume-reversi/ui/board/stone-face";
import { tsumeReversiGroundDesign } from "@/games/tsume-reversi/ui/tsume-reversi-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const ground = "var(--play-ground-color)";
const shadedGround = "var(--play-ground-cut)";
const black = TSUME_REVERSI_BLACK_STONE_COLOR;
const white = "var(--play-touch)";

describe("tsumeReversiGroundDesign", () => {
  const { getContrastRatio, getContrastRatioAcrossSplit } =
    createPlayColorMeter(tsumeReversiGroundDesign);
  const stones = [
    ["黒い石", black],
    ["白い石", white],
  ] as const;

  test.each(stones)(
    "%sを、斜めの境目のどちら側の背景とも見分けられること",
    (_, stone) => {
      const onLitSide = getContrastRatio(stone, ground);
      const onShadedSide = getContrastRatioAcrossSplit(stone);

      expect(onLitSide).toBeGreaterThanOrEqual(1.8);
      expect(onShadedSide).toBeGreaterThanOrEqual(1.8);
    },
  );

  test("黒い石と白い石、白い石とその上の印を、はっきり見分けられること", () => {
    const ratio = getContrastRatio(black, white);

    expect(ratio).toBeGreaterThanOrEqual(10);
  });

  test("残った白を囲む線を、白い石とも背景の濃い側とも見分けられること", () => {
    const onStone = getContrastRatio("var(--play-wrong)", white);
    const onShadedSide = getContrastRatio("var(--play-wrong)", shadedGround);

    expect(onStone).toBeGreaterThanOrEqual(3);
    expect(onShadedSide).toBeGreaterThanOrEqual(2.5);
  });

  test("打てなくなったことを知らせる字を、背景の濃い側でも読めること", () => {
    const ratio = getContrastRatio("var(--play-given)", shadedGround);

    expect(ratio).toBeGreaterThanOrEqual(4);
  });
});
