import {
  findNearestDot,
  findPressedEdge,
  getCellCenter,
  getEdgeCenter,
  toBoardPoint,
} from "@/games/loop-puzzle/ui/board/board-geometry";

/** 横の辺は 0〜8、縦の辺は 9〜16（上の段から左→右）。 */
const grid = { columns: 3, rows: 2 };

describe("toBoardPoint", () => {
  /** 点の間隔が 40px になる、押せる範囲の外接矩形。 */
  const frame = { left: 100, top: 200, width: 160, height: 120 };

  test.each([
    ["左上の点", 120, 220, { x: 0, y: 0 }],
    ["右下の点", 240, 300, { x: 3, y: 2 }],
    ["押せる範囲の左上の角", 100, 200, { x: -0.5, y: -0.5 }],
  ])("%s の座標へ直すこと", (_, clientX, clientY, expected) => {
    const point = toBoardPoint(grid, frame, clientX, clientY);

    expect(point).toEqual(expected);
  });
});

describe("findPressedEdge", () => {
  test.each([
    ["横の辺の中央", { x: 1.5, y: 1 }, 4],
    ["縦の辺の中央", { x: 2, y: 0.5 }, 11],
    ["マスの中の上寄り", { x: 0.5, y: 0.4 }, 0],
    ["マスの中の右寄り", { x: 0.6, y: 0.5 }, 10],
    ["点のすぐ右", { x: 1.1, y: 1.05 }, 4],
    ["点のすぐ下", { x: 1.05, y: 1.1 }, 14],
    ["盤の上の外側", { x: 2.5, y: -0.4 }, 2],
    ["盤の左の外側", { x: -0.4, y: 1.5 }, 13],
    ["マスのちょうど中央", { x: 1.5, y: 0.5 }, null],
    ["中央のすぐ近く", { x: 1.5, y: 0.5 - 0.087 }, null],
    ["中央から上へ少し離れた所", { x: 1.5, y: 0.5 - 0.089 }, 1],
    ["点の真上", { x: 1, y: 1 }, null],
    ["端の点のすぐ外側", { x: -0.064, y: 0 }, null],
    ["点から右へ少し離れた所", { x: 1.066, y: 1 }, 4],
  ])("%s を押したときの辺を返すこと", (_, point, expected) => {
    const edge = findPressedEdge(grid, point);

    expect(edge).toBe(expected);
  });
});

describe("findNearestDot", () => {
  test.each([
    ["点の近く", { x: 1.2, y: 0.8 }, 5],
    ["盤の右下の外側", { x: 3.4, y: 2.4 }, 11],
  ])("%s からいちばん近い点を返すこと", (_, point, expected) => {
    const dot = findNearestDot(grid, point);

    expect(dot).toBe(expected);
  });
});

describe("getEdgeCenter", () => {
  test.each([
    ["横の辺", 4, { x: 1.5, y: 1 }],
    ["縦の辺", 16, { x: 3, y: 1.5 }],
  ])("%s の中央を返すこと", (_, edge, expected) => {
    const center = getEdgeCenter(grid, edge);

    expect(center).toEqual(expected);
  });
});

describe("getCellCenter", () => {
  test("マスの中央を返すこと", () => {
    const center = getCellCenter(grid, 5);

    expect(center).toEqual({ x: 2.5, y: 1.5 });
  });
});
