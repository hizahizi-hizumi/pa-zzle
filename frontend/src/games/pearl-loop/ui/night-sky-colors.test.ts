import {
  type NightSkyColorName,
  nightSkyColors,
} from "@/games/pearl-loop/ui/night-sky-colors";

/** WCAG の相対輝度。`#rrggbb` だけを読む。 */
function getRelativeLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map(
    function toLinear(start) {
      const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    },
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrastRatio(
  one: NightSkyColorName,
  other: NightSkyColorName,
): number {
  const luminances = [one, other].map((name) =>
    getRelativeLuminance(nightSkyColors[name]),
  );
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

describe("nightSkyColors", () => {
  test.each([
    ["糸と夜空", "thread", "sky", 4],
    ["×と夜空", "cross", "sky", 3],
    ["白い真珠と夜空", "white-pearl", "sky", 4.5],
    ["黒い真珠と夜空", "black-pearl", "sky", 2],
    ["違反の赤と夜空", "violation", "sky", 3],
    ["キーボードの枠と夜空", "focus", "sky", 3],
  ] as const)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, one, other, minimum) => {
      const ratio = getContrastRatio(one, other);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
