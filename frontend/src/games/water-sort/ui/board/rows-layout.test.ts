import { getRowsLayout } from "@/games/water-sort/ui/board/rows-layout";
import { TUBE_HEIGHT } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

function getBoardWidth({
  columnCount,
  tubeWidth,
  columnGap,
}: ReturnType<typeof getRowsLayout>): number {
  return columnCount * (tubeWidth + columnGap);
}

describe("getRowsLayout", () => {
  describe("幅 345 のスマートフォンの盤面の場合", () => {
    const boardSize = { width: 345, height: 447 };

    test.each([
      [9, 5, 57],
      [14, 7, 44],
    ])(
      "%d本を2段に並べ、幅に収まる太さの試験管にすること",
      (bottleCount, columnCount, tubeWidth) => {
        const layout = getRowsLayout(bottleCount, boardSize);

        expect(layout.columnCount).toBe(columnCount);
        expect(layout.rowsHeight).toBeGreaterThan(TUBE_HEIGHT * 2);
        expect(layout.rowsHeight).toBeLessThan(TUBE_HEIGHT * 3);
        expect(layout.tubeWidth).toBeCloseTo(tubeWidth, 0);
        expect(getBoardWidth(layout)).toBeLessThanOrEqual(345);
      },
    );
  });

  describe("左右が空くパソコンの盤面の場合", () => {
    const boardSize = { width: 1232, height: 588 };

    test("本数が多くても、試験管をスマートフォンの割合のまま細くしないこと", () => {
      const few = getRowsLayout(6, boardSize);
      const many = getRowsLayout(14, boardSize);

      expect(many.tubeWidth).toBeCloseTo(few.tubeWidth);
      expect(many.tubeWidth).toBeGreaterThan(57);
    });

    test("太い試験管を横に倒せるだけ、上の空きを広げること", () => {
      const phone = getRowsLayout(9, null);
      const pc = getRowsLayout(9, boardSize);

      expect(pc.pourHeadroom).toBeGreaterThan(phone.pourHeadroom);
    });
  });
});
