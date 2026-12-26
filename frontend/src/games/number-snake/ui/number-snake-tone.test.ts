import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";
import { numberSnakeTone } from "@/games/number-snake/ui/number-snake-tone";
import { createPlayColorMeter } from "@/testing/play-colors";

const { getContrastRatio } = createPlayColorMeter(numberSnakeGroundDesign);

const colors = {
  ...numberSnakeTone,
  board: "var(--play-board)",
  given: "var(--play-fixed)",
  "given-ink": "var(--play-touch)",
  "own-ink": "var(--play-own-color)",
  marked: "var(--play-selected)",
  separated: "var(--play-wrong)",
  "separated-own": "var(--play-wrong-face)",
} as const;

describe("numberSnakeTone", () => {
  const cases = [
    ["最初から見えている数字とその節", "given-ink", "given", 6],
    ["最初の数字の節とその縁", "given-outline", "given", 3],
    ["置いた数字とその節", "own-ink", "body", 5],
    ["置いた数字と完成した節", "own-ink", "body-done", 4],
    ["離れた最初の数字とその節", "given-ink", "separated", 4.5],
    ["離れた置いた数字とその節", "separated", "separated-own", 4.5],
    ["離れた置いた数字の節と盤", "separated-own", "board", 1.15],
    ["完成した盤面の最初の数字とその節", "given-ink", "spot-done", 4.5],
    ["完成する前と後の節", "body", "body-done", 1.3],
    ["選んでいる数字の前後のマスと盤", "marked", "board", 1.2],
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
