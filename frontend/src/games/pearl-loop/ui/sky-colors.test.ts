import { type SkyColorName, skyColors } from "@/games/pearl-loop/ui/sky-colors";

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

function getContrastRatio(one: SkyColorName, other: SkyColorName): number {
  const luminances = [one, other].map((name) =>
    getRelativeLuminance(skyColors[name]),
  );
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

describe("skyColors", () => {
  test.each([
    ["糸と空", "thread", "sky", 4],
    ["×と空", "cross", "sky", 3],
    ["白い真珠と空", "white-pearl", "sky", 1.8],
    ["黒い真珠と空", "black-pearl", "sky", 4.5],
    ["違反の赤と空", "violation", "sky", 3],
    ["キーボードの枠と空", "focus", "sky", 3],
  ] as const)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, one, other, minimum) => {
      const ratio = getContrastRatio(one, other);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
