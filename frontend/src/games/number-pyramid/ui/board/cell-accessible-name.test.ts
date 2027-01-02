import { getNumberPyramidCellAccessibleName } from "@/games/number-pyramid/ui/board/cell-accessible-name";

const emptyCell = {
  position: { row: 1, column: 0 },
  value: null,
  source: "entered",
  memo: { numbers: [], draft: null },
  violating: false,
} as const;

describe("getNumberPyramidCellAccessibleName", () => {
  const cases = [
    ["空き", {}, "下から2段目の左から1番目、空き"],
    [
      "メモのある空き",
      { memo: { numbers: [9, 12], draft: 1 } },
      "下から2段目の左から1番目、空き、メモ 9・12・書きかけの1",
    ],
    [
      "桁の足りないメモを残した空き",
      { memo: { numbers: [1, 12], draft: null } },
      "下から2段目の左から1番目、空き、メモ 書きかけの1・12",
    ],
    [
      "4つのメモから、消すメモを選ぶ途中の空き",
      { memo: { numbers: [9, 12, 14, 16], draft: 1 } },
      "下から2段目の左から1番目、空き、メモ 9・12・14・16・消すメモの始めの1",
    ],
    [
      "最初からある数",
      { value: 12, source: "clue" },
      "下から2段目の左から1番目、12、最初からある数",
    ],
    [
      "足し算で埋まった数",
      { value: 12, source: "sum" },
      "下から2段目の左から1番目、12、足し算で埋まった数",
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
