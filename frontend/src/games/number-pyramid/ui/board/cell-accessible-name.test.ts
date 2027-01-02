import { getNumberPyramidCellAccessibleName } from "@/games/number-pyramid/ui/board/cell-accessible-name";

const emptyCell = {
  position: { row: 1, column: 0 },
  value: null,
  clue: false,
  memo: { numbers: [], draft: null },
  violating: false,
};

describe("getNumberPyramidCellAccessibleName", () => {
  const cases = [
    ["空き", {}, "下から2段目の左から1番目、空き"],
    [
      "メモのある空き",
      { memo: { numbers: [9, 12], draft: 1 } },
      "下から2段目の左から1番目、空き、メモ 9・12・書きかけの1",
    ],
    [
      "最初からある数",
      { value: 12, clue: true },
      "下から2段目の左から1番目、12、最初からある数",
    ],
    [
      "合っていない数",
      { value: 12, violating: true },
      "下から2段目の左から1番目、12、合っていない",
    ],
  ] as const;

  test.each(cases)("%sのマスを読み上げること", (_, change, expected) => {
    const name = getNumberPyramidCellAccessibleName({
      ...emptyCell,
      ...change,
    });

    expect(name).toBe(expected);
  });
});
