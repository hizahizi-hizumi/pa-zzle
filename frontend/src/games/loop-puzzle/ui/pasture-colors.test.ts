import {
  type PastureColorName,
  pastureColors,
} from "@/games/loop-puzzle/ui/pasture-colors";

/** WCAG の相対輝度。`#rrggbb` だけを読む。 */
function getRelativeLuminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function getContrastRatio(
  foreground: PastureColorName,
  background: PastureColorName,
): number {
  const [lighter, darker] = [
    getRelativeLuminance(pastureColors[foreground]),
    getRelativeLuminance(pastureColors[background]),
  ].sort((left, right) => right - left);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe("pastureColors", () => {
  test.each([
    ["これから使う数字と草", "clue", "field-stripe", 6],
    ["数が合った数字と草", "clue-settled", "field-stripe", 3],
    ["数が合った数字と、囲い終えた草", "clue-settled", "lush", 4.5],
    ["×と草", "cross", "field-stripe", 2],
    ["杭と草", "post", "field-stripe", 2.5],
    ["柵と草", "fence", "field", 1.6],
    ["柵の縁と、囲い終えた草", "fence-shade", "lush", 1.5],
    ["盤と盤のまわり", "field", "ground", 1.2],
    ["柵の落とす影と草", "shade", "field", 3],
    ["柵と、柵の落とす影", "fence", "shade", 4.5],
    ["立てすぎた数字の丸と、その中の数字", "violation-ink", "violation", 4.5],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("これから使う数字、済んだ数字、×の順に目立つこと", () => {
    const ratios = (["clue", "clue-settled", "cross"] as const).map((name) =>
      getContrastRatio(name, "field"),
    );

    expect(ratios).toEqual(ratios.toSorted((left, right) => right - left));
  });
});
