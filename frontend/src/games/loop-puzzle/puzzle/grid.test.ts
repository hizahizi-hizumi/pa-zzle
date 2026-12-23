import {
  countLoopPuzzleDots,
  countLoopPuzzleEdges,
  findLoopPuzzleEdgeBetween,
  getLoopPuzzleEdgeDots,
  getLoopPuzzleNeighborDot,
  listLoopPuzzleCellEdges,
  listLoopPuzzleDotEdges,
} from "@/games/loop-puzzle/puzzle/grid";

/**
 * 横3×縦2 のマス。点は 0〜11、横の辺は 0〜8、縦の辺は 9〜16。
 * ```text
 *  0 -0-  1 -1-  2 -2-  3
 *  9     10     11     12
 *  4 -3-  5 -4-  6 -5-  7
 * 13     14     15     16
 *  8 -6-  9 -7- 10 -8- 11
 * ```
 */
const grid = { columns: 3, rows: 2 };

describe("countLoopPuzzleDots", () => {
  test("端の点も含めて数えること", () => {
    const count = countLoopPuzzleDots(grid);

    expect(count).toBe(12);
  });
});

describe("countLoopPuzzleEdges", () => {
  test("横の辺と縦の辺を合わせて数えること", () => {
    const count = countLoopPuzzleEdges(grid);

    expect(count).toBe(17);
  });
});

describe("getLoopPuzzleEdgeDots", () => {
  test.each([
    ["左上の横の辺", 0, [0, 1]],
    ["2段目の右端の横の辺", 5, [6, 7]],
    ["右下の横の辺", 8, [10, 11]],
    ["左上の縦の辺", 9, [0, 4]],
    ["右下の縦の辺", 16, [7, 11]],
  ] as const)("%s の両端の点を返すこと", (_, edge, expected) => {
    const dots = getLoopPuzzleEdgeDots(grid, edge);

    expect(dots).toEqual(expected);
  });
});

describe("findLoopPuzzleEdgeBetween", () => {
  const edges = Array.from({ length: 17 }, (_, edge) => {
    const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
    return { edge, from, to };
  });

  test("どの辺も、両端の点をどちらの順で渡しても見つけること", () => {
    const found = edges.map(({ from, to }) => [
      findLoopPuzzleEdgeBetween(grid, from, to),
      findLoopPuzzleEdgeBetween(grid, to, from),
    ]);

    expect(found).toEqual(edges.map(({ edge }) => [edge, edge]));
  });

  test.each([
    ["同じ点", 5, 5],
    ["斜めの点", 0, 5],
    ["2つ先の点", 0, 2],
    ["右端と次の段の左端", 3, 4],
  ])("%s の間には辺が無いこと", (_, dot, otherDot) => {
    const edge = findLoopPuzzleEdgeBetween(grid, dot, otherDot);

    expect(edge).toBeNull();
  });
});

describe("getLoopPuzzleNeighborDot", () => {
  test.each([
    [5, "up", 1],
    [5, "right", 6],
    [5, "down", 9],
    [5, "left", 4],
    [0, "up", null],
    [7, "right", null],
    [11, "down", null],
    [8, "left", null],
  ] as const)(
    "点%d の %s の隣の点を返し、盤の外には null を返すこと",
    (dot, direction, expected) => {
      const neighbor = getLoopPuzzleNeighborDot(grid, dot, direction);

      expect(neighbor).toBe(expected);
    },
  );
});

describe("listLoopPuzzleDotEdges", () => {
  test.each([
    ["左上の角の点", 0, [0, 9]],
    ["上の端の点", 1, [0, 1, 10]],
    ["まわりを囲まれた点", 5, [3, 4, 10, 14]],
    ["右下の角の点", 11, [8, 16]],
  ])("%s につながる辺を返すこと", (_, dot, expected) => {
    const edges = listLoopPuzzleDotEdges(grid, dot);

    expect(edges.sort((left, right) => left - right)).toEqual(expected);
  });
});

describe("listLoopPuzzleCellEdges", () => {
  test.each([
    ["左上", 0, [0, 10, 3, 9]],
    ["右下", 5, [5, 16, 8, 15]],
  ] as const)(
    "%s のマスの辺を上・右・下・左の順に返すこと",
    (_, cell, expected) => {
      const edges = listLoopPuzzleCellEdges(grid, cell);

      expect(edges).toEqual(expected);
    },
  );
});
