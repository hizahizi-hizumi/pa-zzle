import {
  listSkyscrapersSightline,
  parseSkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";

/**
 * ```text
 *    1 3 .
 * 2  . . .  .
 * .  . . .  3
 * 1  . . .  2
 *    . . 2
 * ```
 */
const notation = "200312103002";

describe("parseSkyscrapersBoard", () => {
  test("行ごとの左右、列ごとの上下の順に外の数字を読み、0 を数字の無い所にすること", () => {
    const board = parseSkyscrapersBoard(notation);

    expect(board).toEqual({
      size: 3,
      clues: {
        left: [2, null, 1],
        right: [null, 3, 2],
        top: [1, 3, null],
        bottom: [null, null, 2],
      },
    });
  });

  const invalidCases = [
    ["4辺に等分できない長さ", "2003121030"],
    ["盤面の大きさより大きい数字", "400312103002"],
    ["数字でない文字", ".00312103002"],
  ] as const;

  test.each(invalidCases)("%s の記法を拒否すること", (_, invalidNotation) => {
    const act = () => parseSkyscrapersBoard(invalidNotation);

    expect(act).toThrow(RangeError);
  });
});

describe("listSkyscrapersSightline", () => {
  const cases = [
    ["左", { side: "left", index: 1 }, [3, 4, 5]],
    ["右", { side: "right", index: 1 }, [5, 4, 3]],
    ["上", { side: "top", index: 2 }, [2, 5, 8]],
    ["下", { side: "bottom", index: 2 }, [8, 5, 2]],
  ] as const;

  test.each(cases)(
    "%sから見た1本のマスを、手前から順に返すこと",
    (_, viewpoint, expected) => {
      const result = listSkyscrapersSightline(3, viewpoint);

      expect(result).toEqual(expected);
    },
  );
});
