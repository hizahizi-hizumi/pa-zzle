import {
  type NumberSnakeToneName,
  numberSnakeTone,
} from "@/games/number-snake/ui/number-snake-tone";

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
  foreground: NumberSnakeToneName,
  background: NumberSnakeToneName,
): number {
  const [lighter, darker] = [
    getRelativeLuminance(numberSnakeTone[foreground]),
    getRelativeLuminance(numberSnakeTone[background]),
  ].sort((left, right) => right - left);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe("numberSnakeTone", () => {
  const cases = [
    ["最初から見えている数字とその地", "spot-ink", "spot", 6],
    ["置いた数字と胴", "body-ink", "body", 6],
    ["置いた数字と完成した胴", "body-ink", "body-done", 4],
    ["離れた最初の数字とその地", "spot-ink", "separated", 4.5],
    ["離れた置いた数字とその地", "separated-ink", "separated-soft", 4.5],
    ["離れた置いた数字の地と盤", "separated-soft", "board", 1.15],
    ["完成した盤面の最初の数字とその地", "spot-ink", "spot-done", 4.5],
    ["完成する前と後の胴", "body", "body-done", 1.3],
    ["選んでいる印と盤", "ring", "board", 3],
    ["フォーカスの枠と盤", "focus", "board", 3],
  ] as const;

  test.each(cases)(
    "%sを、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
