import {
  countNumberPyramidCells,
  getNumberPyramidCellIndex,
  getNumberPyramidCellPosition,
  getNumberPyramidRowRange,
  isNumberPyramidCellIndex,
  listNumberPyramidSums,
  parseNumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";

describe("parseNumberPyramidBoard", () => {
  test("上の段から書いた盤面を、いちばん下の段の左から数える並びにすること", () => {
    const board = parseNumberPyramidBoard(["12", ". 4", "5 3 ."]);

    expect(board).toEqual({ baseSize: 3, cells: [5, 3, null, null, 4, 12] });
  });

  test.each([
    ["段ごとに1マスずつ狭くならない", ["12 3", "5 3"]],
    ["数でも空きでもない字がある", ["x", "5 3"]],
  ] as const)("%s盤面を拒否すること", (_, rows) => {
    const act = () => parseNumberPyramidBoard(rows);

    expect(act).toThrow(RangeError);
  });
});

describe("getNumberPyramidCellPosition", () => {
  const cellIndices = Array.from(
    { length: countNumberPyramidCells(6) },
    (_, cellIndex) => cellIndex,
  );

  test("全部のマスで、番号から求めた位置が同じ番号に戻ること", () => {
    const restored = cellIndices.map((cellIndex) =>
      getNumberPyramidCellIndex(6, getNumberPyramidCellPosition(6, cellIndex)),
    );

    expect(restored).toEqual(cellIndices);
  });

  test("盤の外の番号を拒否すること", () => {
    const act = () => getNumberPyramidCellPosition(4, 10);

    expect(act).toThrow(RangeError);
  });
});

describe("isNumberPyramidCellIndex", () => {
  test.each([
    [0, true],
    [9, true],
    [10, false],
    [-1, false],
    [1.5, false],
  ])(
    "下の段が4マスの盤で、番号 %s に %s と答えること",
    (cellIndex, expected) => {
      const inside = isNumberPyramidCellIndex(4, cellIndex);

      expect(inside).toBe(expected);
    },
  );
});

describe("listNumberPyramidSums", () => {
  test("上のマスごとに、すぐ下の2マスを組にすること", () => {
    const sums = listNumberPyramidSums(3);

    expect(sums).toEqual([
      { totalCellIndex: 3, addendCellIndices: [0, 1] },
      { totalCellIndex: 4, addendCellIndices: [1, 2] },
      { totalCellIndex: 5, addendCellIndices: [3, 4] },
    ]);
  });
});

describe("getNumberPyramidRowRange", () => {
  test.each([
    [0, 1, 9],
    [1, 3, 17],
    [2, 7, 33],
    [3, 16, 64],
    [4, 35, 125],
    [5, 76, 244],
  ])(
    "下から %s 段上に入る数を %s から %s までにすること",
    (row, minimum, maximum) => {
      const range = getNumberPyramidRowRange(row);

      expect(range).toEqual({ minimum, maximum });
    },
  );
});
