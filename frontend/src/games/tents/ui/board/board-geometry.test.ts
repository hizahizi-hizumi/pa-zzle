import {
  getTentsBoardSpan,
  getTentsCellCenter,
  toTentsGridPoint,
} from "@/games/tents/ui/board/board-geometry";

describe("getTentsBoardSpan", () => {
  test("マスの数に、外の数字の列の太さを足すこと", () => {
    const result = getTentsBoardSpan(10);

    expect(result).toBe(10.75);
  });
});

describe("外の数字を出さない盤面", () => {
  test("数字の列と行の太さを除いて、大きさ・マスの中心・指の位置を求めること", () => {
    const span = getTentsBoardSpan(3, "hidden");
    const center = getTentsCellCenter(3, 5, "hidden");
    const point = toTentsGridPoint(
      3,
      { left: 10, top: 20, width: 300, height: 300 },
      { clientX: 260, clientY: 170 },
      "hidden",
    );

    expect([span, center, point]).toEqual([
      3,
      { x: 2.5, y: 1.5 },
      { x: 2.5, y: 1.5 },
    ]);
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
