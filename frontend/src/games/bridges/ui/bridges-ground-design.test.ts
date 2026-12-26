import { bridgesGroundDesign } from "@/games/bridges/ui/bridges-ground-design";
import {
  bridgesIslandTones,
  bridgesToneClassNames,
} from "@/games/bridges/ui/bridges-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

/** `fill-[…]` の、空白を `_` にした色を読む。 */
function readArbitraryColor(className: string): string {
  return /\[(.+)\]/.exec(className)?.[1]?.replaceAll("_", " ") ?? "";
}

const colors = {
  ground: "var(--play-ground-color)",
  settledIsland: readArbitraryColor(bridgesIslandTones.exact.land),
  lit: readArbitraryColor(bridgesToneClassNames.islandLit),
  bridge: "var(--play-own-color)",
  gridDot: "var(--play-rule)",
  touch: "var(--play-touch)",
  wrong: "var(--play-wrong)",
} as const;

type ColorName = keyof typeof colors;

const meter = createPlayColorMeter(bridgesGroundDesign);

function getContrastRatio(
  foreground: ColorName,
  background: ColorName,
): number {
  return meter.getContrastRatio(colors[foreground], colors[background]);
}

describe("bridgesGroundDesign", () => {
  test.each([
    ["そろった島の数字と、その島の面", "touch", "settledIsland", 4.5],
    ["そろった島と背景", "settledIsland", "ground", 2.3],
    ["橋と背景", "bridge", "ground", 3],
    ["橋の上に重ねる、架けられる先の線と橋", "touch", "bridge", 4.5],
    ["マスの点と背景", "gridDot", "ground", 1.4],
    ["本数の多すぎる島の数字と、その島の面", "touch", "wrong", 4.5],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("つながり終えた島と橋を、途中の橋より背景から目立たせること", () => {
    const [lit, bridge] = [
      getContrastRatio("lit", "ground"),
      getContrastRatio("bridge", "ground"),
    ];

    expect(lit).toBeGreaterThan(bridge * 1.5);
  });
});
