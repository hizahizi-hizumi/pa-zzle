import { getShikakuCellAccessibleName } from "@/games/shikaku/ui/board/cell-accessible-name";

describe("getShikakuCellAccessibleName", () => {
  const position = { row: 2, column: 1 };
  const rectangle = {
    top: 2,
    left: 0,
    height: 2,
    width: 3,
    isFitting: true,
  } as const;

  const cases = [
    ["空いているマス", null, null, "3行2列"],
    ["合う四角の中の数字", 6, rectangle, "3行2列 数字6 2行3列の四角"],
    [
      "反した四角の中のマス",
      null,
      { ...rectangle, isFitting: false },
      "3行2列 2行3列の四角 決まりに反している",
    ],
  ] as const;

  test.each(cases)(
    "%s の場所・数字・四角を言うこと",
    (_, clue, covering, expected) => {
      const name = getShikakuCellAccessibleName(position, clue, covering);

      expect(name).toBe(expected);
    },
  );
});
