import { wadoKaichinGroundDesign } from "@/games/wado-kaichin/ui/wado-kaichin-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(wadoKaichinGroundDesign);

describe("wadoKaichinGroundDesign", () => {
  test.each([
    ["硬貨のまわりの漢字", "var(--play-touch)", "var(--play-fixed)"],
    ["穴に入れた漢字", "var(--play-own-color)", "var(--play-touch)"],
    ["完成した熟語の漢字", "var(--play-touch)", "var(--play-own-color)"],
    ["打った読み", "var(--play-own-on-selected)", "var(--play-recess)"],
    [
      "穴に入っている候補の漢字",
      "var(--play-own-on-selected)",
      "var(--play-selected)",
    ],
    ["選んでいる行のキーの字", "var(--play-given)", "var(--play-selected)"],
    ["漢字なし", "var(--play-given)", "var(--play-recess)"],
  ])("%sを、載る面の上で読めること", (_, color, face) => {
    const ratio = getContrastRatio(color, face);

    expect(ratio).toBeGreaterThanOrEqual(3);
  });

  test.each([
    ["空いた穴と硬貨", "var(--play-recess)", "var(--play-fixed)"],
    [
      "完成した熟語をつなぐ帯と硬貨",
      "var(--play-own-color)",
      "var(--play-fixed)",
    ],
  ])("%sを見分けられること", (_, face, coin) => {
    const ratio = getContrastRatio(face, coin);

    expect(ratio).toBeGreaterThanOrEqual(1.27);
  });
});
