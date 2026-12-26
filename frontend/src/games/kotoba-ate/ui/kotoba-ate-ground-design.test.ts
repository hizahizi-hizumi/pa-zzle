import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(kotobaAteGroundDesign);

describe("kotobaAteGroundDesign", () => {
  test.each([
    ["前の言葉の列と広い画面のキー", "var(--play-ground-color)"],
    ["狭い画面のキー", "var(--play-touch)"],
  ])("入っていない文字を、%sで手がかりとして読み返せること", (_, face) => {
    expect(getContrastRatio("var(--play-done)", face)).toBeGreaterThanOrEqual(
      3.5,
    );
  });

  test("広い画面で面を持たないキーの字を、背景の上で読めること", () => {
    expect(
      getContrastRatio("var(--play-own-color)", "var(--play-ground-color)"),
    ).toBeGreaterThanOrEqual(3);
  });
});
