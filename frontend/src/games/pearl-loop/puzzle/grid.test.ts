import {
  countPearlLoopEdges,
  findPearlLoopEdgeBetween,
  findPearlLoopEdgeToward,
  getPearlLoopEdgeCells,
  getPearlLoopNeighborCell,
} from "@/games/pearl-loop/puzzle/grid";

/**
 * ```text
 * 0 -0- 1 -1- 2
 * 4     5     6
 * 3 -2- 4 -3- 5
 * ```
 */
const grid = { columns: 3, rows: 2 };

describe("getPearlLoopNeighborCell", () => {
  test.each([
    ["上", 4, "up", 1],
    ["右", 4, "right", 5],
    ["下", 1, "down", 4],
    ["左", 4, "left", 3],
    ["盤の上の外", 1, "up", null],
    ["盤の右の外", 2, "right", null],
    ["盤の下の外", 4, "down", null],
    ["盤の左の外", 3, "left", null],
  ] as const)("%sのマスを求めること", (_, cell, direction, expected) => {
    const neighbor = getPearlLoopNeighborCell(grid, cell, direction);

    expect(neighbor).toBe(expected);
  });
});

describe("findPearlLoopEdgeBetween", () => {
  test.each([
    ["横に並ぶ2マス", 1, 2, 1],
    ["下の段の横に並ぶ2マス", 4, 3, 2],
    ["縦に並ぶ2マス", 5, 2, 6],
    ["段をまたいで番号の続く2マス", 2, 3, null],
    ["斜めの2マス", 0, 4, null],
    ["同じマス", 1, 1, null],
  ])("%sの間の辺を求めること", (_, oneCell, otherCell, expected) => {
    const edge = findPearlLoopEdgeBetween(grid, oneCell, otherCell);

    expect(edge).toBe(expected);
  });
});

describe("findPearlLoopEdgeToward", () => {
  test.each([
    ["盤の中へ向かう辺", "down", 5],
    ["盤の外へ向かう辺", "up", null],
  ] as const)("%sを求めること", (_, direction, expected) => {
    const edge = findPearlLoopEdgeToward(grid, 1, direction);

    expect(edge).toBe(expected);
  });
});

describe("getPearlLoopEdgeCells", () => {
  const edges = Array.from(
    { length: countPearlLoopEdges(grid) },
    (_, edge) => edge,
  );

  test("どの辺も、その両側のマスから同じ辺へ戻れること", () => {
    const found = edges.map((edge) =>
      findPearlLoopEdgeBetween(grid, ...getPearlLoopEdgeCells(grid, edge)),
    );

    expect(found).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
