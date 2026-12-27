import { magicSquareGroundDesign } from "@/games/magic-square/ui/magic-square-ground-design";
import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio, getContrastRatioAcrossSplit } = createPlayColorMeter(
  magicSquareGroundDesign,
);
const ground = "var(--play-ground-color)";
const related = "var(--play-related)";
const own = "var(--play-own-color)";

describe("魔方陣の色", () => {
  test.each([
    ["背景", ground],
    ["背景の濃い側", "var(--play-ground-cut)"],
    ["選んだ列の合計の札", related],
    ["使い終えたキーの面", "var(--play-recess)"],
  ])("済んだことを示す字が、%sの上で読めること", (_, face) => {
    expect(
      getContrastRatio(magicSquareTone.matchedSum, face),
    ).toBeGreaterThanOrEqual(2.3);
  });

  test("選んだ列の面を、背景の濃い側の何も無いマスと見分けられること", () => {
    expect(getContrastRatioAcrossSplit(related, ground)).toBeGreaterThanOrEqual(
      1.1,
    );
  });

  test.each([
    ["置いた数", own, related, 3],
    [
      "選んだマスの置いた数",
      "var(--play-own-on-selected)",
      "var(--play-selected)",
      3,
    ],
    ["メモ", "var(--play-memo)", related, 4],
  ])("%sを読めること", (_, text, face, minimum) => {
    expect(getContrastRatio(text, face)).toBeGreaterThanOrEqual(minimum);
  });

  test("最初からある数と置いた数を、明るさでも見分けられること", () => {
    expect(getContrastRatio(own, "var(--play-given)")).toBeGreaterThanOrEqual(
      1.8,
    );
  });
});
