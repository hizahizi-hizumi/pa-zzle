import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";
import { skyColors } from "@/games/pearl-loop/ui/sky-colors";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(pearlLoopGroundDesign);

describe("skyColors", () => {
  describe.each([
    ["明るい側", "var(--play-ground-color)"],
    ["濃い側", "var(--play-ground-cut)"],
  ])("空の%sの場合", (_, ground) => {
    test.each([
      ["白い真珠", "white-pearl", 1.8],
      ["黒い真珠", "black-pearl", 4.5],
      ["マスの真ん中の点", "cell-dot", 2.2],
      ["キーボードの枠", "focus", 3],
    ] as const)(
      "%s (%s) を輝度比 %s 以上に見分けられること",
      (_, name, minimum) => {
        const ratio = getContrastRatio(skyColors[name], ground);

        expect(ratio).toBeGreaterThanOrEqual(minimum);
      },
    );
  });
});
