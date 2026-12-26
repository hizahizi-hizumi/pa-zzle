import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { pastureColors } from "@/games/loop-puzzle/ui/pasture-colors";
import { createPlayColorMeter } from "@/testing/play-colors";

const colors = {
  ...pastureColors,
  ground: "var(--play-ground-color)",
  line: "var(--play-line-color)",
  mark: "var(--play-mark)",
  given: "var(--play-given)",
  touch: "var(--play-touch)",
  wrong: "var(--play-wrong)",
} as const;

type ColorName = keyof typeof colors;

const meter = createPlayColorMeter(loopPuzzleGroundDesign);

function getContrastRatio(
  foreground: ColorName,
  background: ColorName,
): number {
  return meter.getContrastRatio(colors[foreground], colors[background]);
}

describe("pastureColors", () => {
  test.each([
    ["これから使う数字と草", "given", "ground", 6],
    ["数が合った数字・柵の縁取りと草", "line", "ground", 3],
    ["数が合った数字・柵の縁取りと、囲い終えた草", "line", "lush", 3.4],
    ["×と草", "mark", "ground", 2],
    ["杭と草", "post", "ground", 2.5],
    ["柵と草", "fence", "ground", 1.6],
    ["柵と、柵の縁取り", "fence", "line", 4.5],
    ["立てすぎた数字の丸と、その中の数字", "touch", "wrong", 4.5],
  ] as const)(
    "%s を、輝度比で見分けられること",
    (_, foreground, background, minimum) => {
      const ratio = getContrastRatio(foreground, background);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );

  test("これから使う数字を、済んだ数字と×より目立たせること", () => {
    const [given, ...others] = (["given", "line", "mark"] as const).map(
      (name) => getContrastRatio(name, "ground"),
    );

    expect(given).toBeGreaterThan(Math.max(...others) * 1.7);
  });
});
