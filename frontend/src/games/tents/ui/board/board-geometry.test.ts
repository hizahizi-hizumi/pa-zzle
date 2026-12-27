import {
  getTentsBoardLayout,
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
  test("数字の列と行の太さを除いて、大きさと指の位置を求めること", () => {
    const layout = getTentsBoardLayout(3, "hidden");
    const point = toTentsGridPoint(
      3,
      { left: 10, top: 20, width: 300, height: 300 },
      { clientX: 260, clientY: 170 },
      "hidden",
    );

    expect([layout, point]).toEqual([
      { width: 3, height: 3, cellsLeft: 0, cellsTop: 0 },
      { x: 2.5, y: 1.5 },
    ]);
  });
});
