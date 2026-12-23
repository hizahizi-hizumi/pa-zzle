import {
  extendStraightStroke,
  findBoardTarget,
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
  const fromCell5 = startStraightStroke(5);
  const cases = [
    ["隣のマスへ少し滑った", fromCell5, { x: 2.1, y: 1.5 }, null, [5]],
    ["右へ2マス動いた", fromCell5, { x: 3.2, y: 1.5 }, "row", [5, 6, 7]],
    ["左へ1マス動いた", fromCell5, { x: 0.8, y: 1.5 }, "row", [5, 4]],
    ["下へ2マス動いた", fromCell5, { x: 1.5, y: 3.5 }, "column", [5, 9, 13]],
    ["上の盤の外まで動いた", fromCell5, { x: 1.5, y: -2 }, "column", [5, 1]],
    [
      "横へなぞる途中で隣の行へはみ出した",
      { axis: "row", cellIndices: [5, 6] },
      { x: 3.5, y: 2.6 },
      "row",
      [5, 6, 7],
    ],
    [
      "横へなぞってから戻り、下へ出た",
      { axis: "row", cellIndices: [5, 6] },
      { x: 1.5, y: 1.9 },
      null,
      [5],
    ],
  ] as const;

  test.each(cases)(
    "%s ときの向きとマスを返すこと",
    (_, stroke, point, axis, cellIndices) => {
      const result = extendStraightStroke(4, stroke, point);

      expect(result).toEqual({ axis, cellIndices });
    },
  );
});
