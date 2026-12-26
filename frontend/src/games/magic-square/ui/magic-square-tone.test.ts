import { magicSquareGroundDesign } from "@/games/magic-square/ui/magic-square-ground-design";
import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(magicSquareGroundDesign);

describe("magicSquareTone", () => {
  test.each([
    ["背景", "var(--play-ground-color)"],
    ["背景の濃い側", "var(--play-ground-cut)"],
    ["選んだ列の面", "var(--play-related)"],
  ])("合った合計の数が、%sの上で読めること", (_, ground) => {
    expect(
      getContrastRatio(magicSquareTone.matchedSum, ground),
    ).toBeGreaterThanOrEqual(2.3);
  });
});
