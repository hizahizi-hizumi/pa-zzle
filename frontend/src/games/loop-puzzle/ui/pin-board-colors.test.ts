import {
  type PinBoardColorName,
  pinBoardColors,
} from "@/games/loop-puzzle/ui/pin-board-colors";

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
  foreground: PinBoardColorName,
  background: PinBoardColorName,
): number {
  const [lighter, darker] = [
    getRelativeLuminance(pinBoardColors[foreground]),
    getRelativeLuminance(pinBoardColors[background]),
  ].sort((left, right) => right - left);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe("pinBoardColors", () => {
  test.each([
    ["数字と板", "clue", "board", 7],
    ["ひもと板", "string", "board", 4.5],
    ["ピンと板", "pin", "board", 4.5],
    ["×と板", "chalk", "board", 4.5],
    ["本数が合った数字と板", "clue-settled", "board", 3],
    ["引きすぎた数字の丸と、その中の数字", "violation", "board", 4.5],
    ["光った後のひもと布", "string-lit", "cloth", 4.5],
    ["板と盤のまわり", "board", "ground", 7],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("数字が、ひもと×より明るく見えること", () => {
    const [clue, string, chalk] = (["clue", "string", "chalk"] as const).map(
      (name) => getContrastRatio(name, "board"),
    );

    expect(clue).toBeGreaterThan(string ?? 0);
    expect(clue).toBeGreaterThan(chalk ?? 0);
  });
});
