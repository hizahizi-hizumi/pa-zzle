import {
  type HakoiriMusumePieceKind,
  hakoiriMusumePieceShapes,
} from "@/games/hakoiri-musume/puzzle/board";
import { parseHakoiriMusumeArrangement } from "@/games/hakoiri-musume/puzzle/notation";
import {
  getBoxCellOrigin,
  getBoxDimensions,
  getBoxExtent,
  getBoxRect,
  getExitBand,
  getExitJambs,
  getPieceOutline,
  getRimSegments,
  toBoxCellPoint,
} from "@/games/hakoiri-musume/ui/board/board-geometry";

const layouts = {
  bottom: parseHakoiriMusumeArrangement("2x3;AA/AA/..;bottom0-1@1.0")!.layout,
  top: parseHakoiriMusumeArrangement("2x3;../AA/AA;top0-1@0.0")!.layout,
  right: parseHakoiriMusumeArrangement("3x2;AA./AA.;right0-1@0.1")!.layout,
};

describe("toBoxCellPoint", () => {
  const cases = Object.entries(layouts).map(([side, layout]) => {
    const { left, top, width, height } = getBoxRect(
      layout,
      { row: 1, column: 0 },
      { columns: 1, rows: 1 },
    );
    return {
      side,
      layout,
      xRatio: (left + width / 2) / 100,
      yRatio: (top + height / 2) / 100,
    };
  });

  test.each(cases)(
    "$side に出口のある箱で、描いたマスの中心を、そのマスとして読み取ること",
    ({ layout, xRatio, yRatio }) => {
      const point = toBoxCellPoint(layout, xRatio, yRatio);

      expect(point.row).toBeCloseTo(1.5);
      expect(point.column).toBeCloseTo(0.5);
    },
  );
});

describe("getBoxCellOrigin", () => {
  describe("横に出口のある箱の場合", () => {
    const layout = layouts.right;
    const centeredX = (getBoxExtent(layout).width - layout.columns) / 2;

    test("マスの並びを外形の左右の中央に置くこと", () => {
      const { x } = getBoxCellOrigin(layout);

      expect(x).toBeCloseTo(centeredX);
    });
  });
});

describe("getPieceOutline", () => {
  const cases: [HakoiriMusumePieceKind, number][] = [
    ["small", 4],
    ["square", 4],
    ["bend-up-right", 6],
  ];

  test.each(cases)(
    "%s の輪郭を、丸めた角 %i つで閉じること",
    (kind, cornerCount) => {
      const outline = getPieceOutline(
        layouts.bottom,
        hakoiriMusumePieceShapes[kind],
      );

      expect(outline.match(/A/g)).toHaveLength(cornerCount);
      expect(outline.endsWith("Z")).toBe(true);
    },
  );
});

describe("getRimSegments", () => {
  const cases = Object.entries(layouts).map(([side, layout]) => ({
    side,
    layout,
    rim: getBoxDimensions(layout).rim,
    segments: getRimSegments(layout),
  }));

  test.each(cases)(
    "$side に出口のある箱で、縁の太さを四辺で揃えること",
    ({ segments, rim }) => {
      for (const { width, height } of segments) {
        expect(Math.min(width, height)).toBeCloseTo(rim);
      }
    },
  );

  test.each(cases)(
    "$side の出口に縁を渡さず、出口の両側の縁とつなげること",
    ({ segments, layout }) => {
      const goal = layout.goals[0]!;
      const opening = getExitBand(layout, goal, { outward: 1 });
      const overlaps = segments.filter(
        ({ x, y, width, height }) =>
          x < opening.x + opening.width - 1e-9 &&
          opening.x + 1e-9 < x + width &&
          y < opening.y + opening.height - 1e-9 &&
          opening.y + 1e-9 < y + height,
      );

      expect(overlaps).toEqual([]);
      expect(getExitJambs(layout, goal)).toHaveLength(2);
    },
  );
});
