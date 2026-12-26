import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";
import { numberSnakeTone } from "@/games/number-snake/ui/number-snake-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(numberSnakeGroundDesign);

const colors = {
  ...numberSnakeTone,
  board: "var(--play-ground-color)",
  given: "var(--play-fixed)",
  "given-ink": "var(--play-touch)",
  "own-ink": "var(--play-own-color)",
  own: "var(--play-touch)",
  marked: "var(--play-selected)",
  separated: "var(--play-wrong)",
} as const;

describe("numberSnakeTone", () => {
  const cases = [
    ["最初から見えている数字とその節", "given-ink", "given", 6],
    ["最初の数字の節と、交わる所を切り分ける背景の色", "board", "given", 3],
    ["置いた数字とその節", "own-ink", "own", 5],
    ["置いた数字の節と盤", "own", "board", 1.5],
    ["置いた数字の節と、最初の数字の節", "own", "given", 6],
    ["離れた数字とその節", "given-ink", "separated", 4.5],
    ["離れた数字の節と盤", "separated", "board", 1.15],
    ["完成した数字とその節", "given-ink", "completed", 4.5],
    ["完成した節と盤", "completed", "board", 2.5],
    ["選んでいる数字の前後のマスと盤", "marked", "board", 1.27],
    ["フォーカスの枠と盤", "focus", "board", 3],
  ] as const;

  test.each(cases)(
    "%sを、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(colors[foreground], colors[background]);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
