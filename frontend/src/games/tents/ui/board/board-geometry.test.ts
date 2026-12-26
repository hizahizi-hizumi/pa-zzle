import {
  getTentsBoardLayout,
  getTentsCellCenter,
  toTentsGridPoint,
} from "@/games/tents/ui/board/board-geometry";

describe("getTentsBoardLayout", () => {
  test.each([6, 7, 8, 9, 10])(
    "%i マスの盤面で、マスの並びを、左右に同じ幅を空けて真ん中に置くこと",
    (size) => {
      const { width, height, cellsLeft, cellsTop } = getTentsBoardLayout(size);

      expect(width - cellsLeft - size).toBeCloseTo(cellsLeft);
      expect(height - cellsTop).toBeCloseTo(size);
    },
  );
});

describe("外の数字を出さない盤面", () => {
  test("数字の列と行の太さを除いて、大きさ・マスの中心・指の位置を求めること", () => {
    const layout = getTentsBoardLayout(3, "hidden");
    const center = getTentsCellCenter(3, 5, "hidden");
    const point = toTentsGridPoint(
      3,
      { left: 10, top: 20, width: 300, height: 300 },
      { clientX: 260, clientY: 170 },
      "hidden",
    );

    expect([layout, center, point]).toEqual([
      { width: 3, height: 3, cellsLeft: 0, cellsTop: 0 },
      { x: 2.5, y: 1.5 },
      { x: 2.5, y: 1.5 },
    ]);
  });
});

describe("getTentsCellCenter", () => {
  const { cellsLeft, cellsTop } = getTentsBoardLayout(3);
  const cases = [
    ["左上のマス", 0, { x: 0.5, y: 0.5 }],
    ["2行3列のマス", 5, { x: 2.5, y: 1.5 }],
  ] as const;

  test.each(cases)(
    "%s の中心を、外の数字の列と行の分ずらして返すこと",
    (_, cellIndex, offsetFromCells) => {
      const result = getTentsCellCenter(3, cellIndex);

      expect(result).toEqual({
        x: cellsLeft + offsetFromCells.x,
        y: cellsTop + offsetFromCells.y,
      });
    },
  );
});
