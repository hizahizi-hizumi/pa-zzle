import {
  type WorkshopColorName,
  workshopColors,
} from "@/games/make-24/ui/workshop-colors";

/** WCAG の相対輝度。`#rrggbb` だけを読む。 */
function getRelativeLuminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

describe("workshopColors", () => {
  const cases = [
    ["地金の数と地金", "ink", "silver-plate", 7],
    ["冷えた地金の数と冷えた地金", "ink", "cold-plate", 4.5],
    ["溶けた地金の数と溶けた地金", "ink", "molten-plate", 4.5],
    ["延べ棒の式と金", "gold-ink", "gold-plate", 7],
    ["鋳型の24と鋳型の底", "mold-ink", "mold-floor", 4.5],
    ["押せる記号と駒", "ink", "tool", 7],
    ["地金と煉瓦", "silver-plate", "brick", 3],
    ["冷えた地金と煉瓦", "cold-plate", "brick", 2],
  ] as const satisfies readonly (readonly [
    string,
    WorkshopColorName,
    WorkshopColorName,
    number,
  ])[];

  test.each(cases)(
    "%s を、輝度比 %s:%s で %s 以上に見分けられること",
    (_, foreground, background, minimum) => {
      const [darker = 0, lighter = 0] = [foreground, background]
        .map((name) => getRelativeLuminance(workshopColors[name]))
        .sort((left, right) => left - right);
      const ratio = (lighter + 0.05) / (darker + 0.05);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
