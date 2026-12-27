import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(pearlLoopGroundDesign);

describe("pearlLoopGroundDesign", () => {
  describe.each([
    ["明るい側", "var(--play-ground-color)"],
    ["濃い側", "var(--play-ground-cut)"],
  ])("背景の%sの場合", (_, ground) => {
    test.each([
      ["糸", "var(--play-own-color)"],
      ["×", "var(--play-mark)"],
      ["選んだ所の線", "var(--play-line-color)"],
    ] as const)("%s (%s) を輝度比 3 以上に見分けられること", (_, color) => {
      const ratio = getContrastRatio(color, ground);

      expect(ratio).toBeGreaterThanOrEqual(3);
    });
  });

  test.each([
    ["明るい側", "var(--play-ground-color)", 3],
    ["濃い側", "var(--play-ground-cut)", 2.7],
  ] as const)(
    "違反の赤い線を、背景の%sで見分けられること",
    (_, ground, minimum) => {
      const ratio = getContrastRatio("var(--play-wrong)", ground);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
