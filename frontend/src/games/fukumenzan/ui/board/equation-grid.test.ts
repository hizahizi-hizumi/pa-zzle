import {
  getFukumenzanColumnCount,
  listFukumenzanLetterCells,
} from "@/games/fukumenzan/ui/board/equation-grid";

describe("getFukumenzanColumnCount", () => {
  const cases = [
    ["最後の足す数の左が空く式", ["XBUX", "XUN"], "MUMMB", 5],
    ["ほかの足す数だけが答えと同じ長さの式", ["PWFJW", "JWWF"], "BWCLW", 5],
    ["最後の足す数が答えと同じ長さの式", ["WTC", "KLW"], "LYK", 4],
  ] as const;

  test.each(cases)(
    "%sの列の数を、＋を書く空きを含めて返すこと",
    (_, addends, result, expected) => {
      const columnCount = getFukumenzanColumnCount({ addends, result });

      expect(columnCount).toBe(expected);
    },
  );
});

describe("listFukumenzanLetterCells", () => {
  test("どの数も右端の列にそろえて、文字のマスを並べること", () => {
    const cells = listFukumenzanLetterCells({
      addends: ["AB", "C"],
      result: "DEF",
    });

    expect(cells).toEqual([
      { letterText: "A", row: 0, column: 1 },
      { letterText: "B", row: 0, column: 2 },
      { letterText: "C", row: 1, column: 2 },
      { letterText: "D", row: 2, column: 0 },
      { letterText: "E", row: 2, column: 1 },
      { letterText: "F", row: 2, column: 2 },
    ]);
  });
});
