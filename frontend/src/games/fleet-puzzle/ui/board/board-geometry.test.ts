import {
  extendStraightStroke,
  findBoardTarget,
  getLengthSpan,
  startStraightStroke,
} from "@/games/fleet-puzzle/ui/board/board-geometry";

describe("findBoardTarget", () => {
  const cases = [
    ["マスの中", { x: 1.5, y: 2.9 }, { kind: "cell", cellIndex: 9 }],
    [
      "左の数字の帯",
      { x: -0.4, y: 2.5 },
      { kind: "line", line: { axis: "row", index: 2 } },
    ],
    [
      "上の数字の帯より外の余白",
      { x: 3.5, y: -1.1 },
      { kind: "line", line: { axis: "column", index: 3 } },
    ],
    ["左上の角", { x: -0.4, y: -0.4 }, null],
    ["右の余白", { x: 4.1, y: 1 }, null],
  ] as const;

  test.each(cases)("%s で押した物を返すこと", (_, point, expected) => {
    const result = findBoardTarget(4, point);

    expect(result).toEqual(expected);
  });
});

describe("extendStraightStroke", () => {
  const fromCell5 = startStraightStroke(5, "water");
  const rightward = extendStraightStroke(4, fromCell5, { x: 2.5, y: 1.5 });
  const returned = extendStraightStroke(4, rightward, { x: 1.5, y: 1.9 });
  const cases = [
    ["隣のマスへ少し滑った", fromCell5, { x: 2.1, y: 1.5 }, null, [5], null],
    ["右へ2マス動いた", fromCell5, { x: 3.2, y: 1.5 }, "row", [5, 6, 7], 6],
    ["左へ1マス動いた", fromCell5, { x: 0.8, y: 1.5 }, "row", [5, 4], 4],
    ["下へ2マス動いた", fromCell5, { x: 1.5, y: 3.5 }, "column", [5, 9, 13], 9],
    ["上の盤の外まで動いた", fromCell5, { x: 1.5, y: -2 }, "column", [5, 1], 1],
    [
      "横へなぞる途中で隣の行へはみ出した",
      rightward,
      { x: 3.5, y: 2.6 },
      "row",
      [5, 6, 7],
      6,
    ],
    [
      "右へなぞってから始めのマスへ戻った",
      rightward,
      { x: 1.5, y: 1.9 },
      null,
      [5],
      6,
    ],
    [
      "右へなぞって戻ってから、下へ出た",
      returned,
      { x: 1.5, y: 2.5 },
      "column",
      [5, 9],
      6,
    ],
    [
      "右へなぞってから、左へ折り返した",
      rightward,
      { x: 0.5, y: 1.5 },
      "row",
      [5, 4],
      6,
    ],
  ] as const;

  test.each(cases)(
    "%s ときの向き・マス・最初に入った隣のマスを返すこと",
    (_, straight, point, axis, cellIndices, firstNeighborIndex) => {
      const result = extendStraightStroke(4, straight, point);

      expect(result).toEqual({
        axis,
        stroke: { mark: "water", cellIndices, firstNeighborIndex },
      });
    },
  );
});

describe("getLengthSpan", () => {
  test.each([
    ["縁に接しない横の船は、上", [12, 13, 14], [], 1.86, 3.5, false],
    ["上の縁に接する横の船は、下", [1, 2, 3], [], 1.14, 2.5, false],
    ["縁に接しない縦の船は、左", [7, 12, 17], [], 1.86, 2.5, true],
    [
      "上でくっついている船は、下",
      [11, 12, 13],
      [{ x: 2, y: 2 }],
      3.14,
      2.5,
      false,
    ],
    [
      "上が縁で下がくっついている船は、✕を避けて数をずらした下",
      [1, 2, 3],
      [{ x: 2.5, y: 1 }],
      1.14,
      2,
      false,
    ],
  ] as const)(
    "%sに添えること",
    (_, run, touchingPoints, across, along, vertical) => {
      const span = getLengthSpan(5, run, touchingPoints);

      expect(span.vertical).toBe(vertical);
      expect(vertical ? span.label.x : span.label.y).toBeCloseTo(across);
      expect(vertical ? span.label.y : span.label.x).toBeCloseTo(along);
      expect(vertical ? span.from.x : span.from.y).toBeCloseTo(across);
      expect(vertical ? span.to.x : span.to.y).toBeCloseTo(across);
    },
  );
});
