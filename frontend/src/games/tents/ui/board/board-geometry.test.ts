import {
  getTentsBoardSpan,
  getTentsCellCenter,
} from "@/games/tents/ui/board/board-geometry";

describe("getTentsBoardSpan", () => {
  test("マスの数に、外の数字の列の太さを足すこと", () => {
    const result = getTentsBoardSpan(10);

    expect(result).toBe(10.75);
  });
});

describe("getTentsCellCenter", () => {
  const cases = [
    ["左上のマス", 0, { x: 1.25, y: 1.25 }],
    ["2行3列のマス", 5, { x: 3.25, y: 2.25 }],
  ] as const;

  test.each(cases)(
    "%s の中心を、外の数字の列と行の分ずらして返すこと",
    (_, cellIndex, expected) => {
      const result = getTentsCellCenter(3, cellIndex);

      expect(result).toEqual(expected);
    },
  );
});
