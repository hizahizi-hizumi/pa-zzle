import { getNumberSnakeCellAccessibleName } from "@/games/number-snake/ui/board/cell-accessible-name";

describe("getNumberSnakeCellAccessibleName", () => {
  const cases = [
    [
      "空いているマス",
      { number: null, given: false, separated: false },
      "2行3列 空き",
    ],
    [
      "最初から見えている数字",
      { number: 12, given: true, separated: false },
      "2行3列 12 最初の数字",
    ],
    [
      "離れている置いた数字",
      { number: 5, given: false, separated: true },
      "2行3列 5 離れている",
    ],
  ] as const;

  test.each(cases)("%sを、位置と中身で読み上げること", (_, view, expected) => {
    const name = getNumberSnakeCellAccessibleName({ row: 1, column: 2 }, view);

    expect(name).toBe(expected);
  });
});
