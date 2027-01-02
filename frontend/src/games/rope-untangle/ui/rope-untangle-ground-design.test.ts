import { ropeUntangleRopeTones } from "@/games/rope-untangle/ui/board/rope-untangle-tone";
import { ropeUntangleGroundDesign } from "@/games/rope-untangle/ui/rope-untangle-ground-design";
import { createPlayColorMeter } from "@/testing/play-colors";

/** `stroke-[…]` の、空白を `_` にした色を読む。 */
function readArbitraryColor(className: string): string {
  return /\[(.+)\]/.exec(className)?.[1]?.replaceAll("_", " ") ?? "";
}

const colors = {
  ground: "var(--play-ground-color)",
  rope: "var(--play-touch)",
  untangledRope: readArbitraryColor(ropeUntangleRopeTones.untangled),
  blockingRope: "var(--play-wrong)",
  pin: "var(--play-fixed)",
  selectedEnd: "var(--play-selected)",
} as const;

type ColorName = keyof typeof colors;

const meter = createPlayColorMeter(ropeUntangleGroundDesign);

describe("ropeUntangleGroundDesign", () => {
  test.each([
    ["ほどけたロープと背景", "untangledRope", "ground", 2.3],
    ["ほどけたロープと、重なりのあるロープ", "rope", "untangledRope", 4],
    ["上に乗っているロープと背景", "blockingRope", "ground", 2.3],
    ["上に乗っているロープと、ほかのロープ", "rope", "blockingRope", 4],
    ["留めてある板と、動かせる端", "rope", "pin", 7],
    ["留めてある板と背景", "pin", "ground", 4.5],
    ["選んだ端と、ほかの端", "rope", "selectedEnd", 2],
  ] as const satisfies readonly (readonly [
    string,
    ColorName,
    ColorName,
    number,
  ])[])(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = meter.getContrastRatio(
        colors[foreground],
        colors[background],
      );

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("ほどけたロープを、斜めの境目の濃い側の背景とも見分けられること", () => {
    const ratio = meter.getContrastRatioAcrossSplit(colors.untangledRope);

    expect(ratio).toBeGreaterThanOrEqual(1.1);
  });
});
