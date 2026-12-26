import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { pastureColors } from "@/games/loop-puzzle/ui/pasture-colors";

/** `#rrggbbaa` を `#rrggbb` の地に重ねた色。 */
function overlay(color: string, ground: string): string {
  const read = (hex: string, start: number) =>
    Number.parseInt(hex.slice(start, start + 2), 16);
  const alpha = read(color, 7) / 255;
  const channels = [1, 3, 5].map((start) =>
    Math.round(alpha * read(color, start) + (1 - alpha) * read(ground, start))
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${channels.join("")}`;
}

const { done, mark } = loopPuzzleGroundDesign.partColors;

const colors = {
  ...pastureColors,
  ground: loopPuzzleGroundDesign.groundColor,
  line: loopPuzzleGroundDesign.lineColor,
  mark,
  "done-on-field": overlay(done, pastureColors.field),
  "done-on-lush": overlay(done, pastureColors.lush),
  // puzzle.css の [data-play-scene] が計算する値。
  given: "#273b2b",
  touch: "#fffefb",
  wrong: "#b3261b",
} as const;

type ColorName = keyof typeof colors;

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
  foreground: ColorName,
  background: ColorName,
): number {
  const [lighter, darker] = [
    getRelativeLuminance(colors[foreground]),
    getRelativeLuminance(colors[background]),
  ].sort((left, right) => right - left);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

describe("pastureColors", () => {
  test.each([
    ["これから使う数字と草", "given", "field", 6],
    ["数が合った数字と草", "done-on-field", "field", 3],
    ["数が合った数字と、囲い終えた草", "done-on-lush", "lush", 3.4],
    ["×と草", "mark", "field", 2],
    ["杭と草", "post", "field", 2.5],
    ["柵と草", "fence", "field", 1.6],
    ["柵の縁取りと草", "line", "field", 3],
    ["柵の縁取りと、囲い終えた草", "line", "lush", 3],
    ["柵と、柵の縁取り", "fence", "line", 4.5],
    ["盤と盤のまわり", "field", "ground", 1.2],
    ["立てすぎた数字の丸と、その中の数字", "touch", "wrong", 4.5],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("これから使う数字を、済んだ数字と×より目立たせること", () => {
    const [given, ...others] = (
      ["given", "done-on-field", "mark"] as const
    ).map((name) => getContrastRatio(name, "field"));

    expect(given).toBeGreaterThan(Math.max(...others) * 2);
  });
});
