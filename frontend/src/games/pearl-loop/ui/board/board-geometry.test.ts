import {
  findNearestCell,
  findPressedEdge,
  getBoardToPearlWidthRatio,
  getEdgeCenter,
  toBoardPoint,
} from "@/games/pearl-loop/ui/board/board-geometry";

/**
 * ```text
 * 0 -0- 1 -1- 2
 * 4     5     6
 * 3 -2- 4 -3- 5
 * ```
 */
const grid = { columns: 3, rows: 2 };

describe("getEdgeCenter", () => {
  test.each([
    ["横に並ぶ2マス", 1, { x: 2, y: 0.5 }],
    ["縦に並ぶ2マス", 4, { x: 0.5, y: 1 }],
  ])("%sの境目の真ん中を返すこと", (_, edge, expected) => {
    const center = getEdgeCenter(grid, edge);

    expect(center).toEqual(expected);
  });
});

describe("toBoardPoint", () => {
  const frame = { left: 10, top: 20, width: 160, height: 120 };

  test("盤の外まで広げた押せる範囲の座標から、盤面の座標を求めること", () => {
    const point = toBoardPoint(grid, frame, 110, 60);

    expect(point).toEqual({ x: 2, y: 0.5 });
  });
});

describe("getBoardToPearlWidthRatio", () => {
  test("左右の端の真珠の縁から縁までの長さに対する、盤面の絵の幅の比を返すこと", () => {
    const ratio = getBoardToPearlWidthRatio(grid);

    expect(ratio).toBeCloseTo(3.12 / 2.65);
  });
});

describe("findNearestCell", () => {
  test.each([
    ["マスの中", { x: 1.2, y: 1.9 }, 4],
    ["盤の左上の外", { x: -0.4, y: -0.4 }, 0],
    ["盤の右下の外", { x: 3.4, y: 2.4 }, 5],
  ])("%sの点にいちばん近いマスを返すこと", (_, point, expected) => {
    const cell = findNearestCell(grid, point);

    expect(cell).toBe(expected);
  });
});

describe("findPressedEdge", () => {
  test.each([
    ["横に並ぶ2マスの境目の上", { x: 2, y: 0.5 }, 1],
    ["縦に並ぶ2マスの境目の少し上", { x: 1.5, y: 0.9 }, 5],
    ["マスの中央から右へ少しずれた所", { x: 1.66, y: 0.5 }, 1],
    ["マスの中央のそば", { x: 1.64, y: 0.5 }, null],
    ["盤の外枠がいちばん近い所", { x: 0.7, y: 0.05 }, null],
    ["盤の下の外", { x: 1.3, y: 2.4 }, null],
    ["盤の端のマスの、外枠より境目に近い所", { x: 0.9, y: 0.2 }, 0],
  ])("%sを押したときの境目を選ぶこと", (_, point, expected) => {
    const edge = findPressedEdge(grid, point);

    expect(edge).toBe(expected);
  });
});
