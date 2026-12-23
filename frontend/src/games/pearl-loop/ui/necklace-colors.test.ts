import {
  type NecklaceColorName,
  necklaceColors,
} from "@/games/pearl-loop/ui/necklace-colors";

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
  one: NecklaceColorName,
  other: NecklaceColorName,
): number {
  const luminances = [one, other].map((name) =>
    getRelativeLuminance(necklaceColors[name]),
  );
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

describe("necklaceColors", () => {
  test.each([
    ["糸と布", "thread", "cloth", 4.5],
    ["×と布", "cross", "cloth", 3],
    ["白い真珠の縁と布", "white-pearl-rim", "cloth", 3],
    ["黒い真珠と布", "black-pearl", "cloth", 4.5],
    ["白い真珠と黒い真珠", "white-pearl-shade", "black-pearl", 3],
    ["合った印と布", "satisfied", "cloth", 3],
    ["違反の赤と布", "violation", "cloth", 4.5],
  ] as const)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, one, other, minimum) => {
      const ratio = getContrastRatio(one, other);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
