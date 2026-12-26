import {
  assertTentsBoard,
  countTentsByLine,
  listTentsAdjacentIndices,
  listTentsSurroundingIndices,
  parseTentsSolvedLayout,
  type TentsBoard,
} from "@/games/tents/puzzle/board";

describe("parseTentsSolvedLayout", () => {
  const rows = ["TA.", "...", "AT."];
  const invalidCases = [
    ["未知の記法", ["T#", ".."]],
    ["行の長さが一辺と違う", ["TA.", ".."]],
    ["一辺が1マス", ["T"]],
  ] as const;

  test("木の並び・答えのテントを数えた外の数字・答えの置き方を返すこと", () => {
    const result = parseTentsSolvedLayout(rows);

    expect(result).toEqual({
      board: {
        size: 3,
        squares: [
          "tree",
          "ground",
          "ground",
          "ground",
          "ground",
          "ground",
          "ground",
          "tree",
          "ground",
        ],
        rowTentCounts: [1, 0, 1],
        columnTentCounts: [1, 1, 0],
      },
      solution: [null, "tent", null, null, null, null, "tent", null, null],
    });
  });

  test.each(invalidCases)("%s の盤面を拒否すること", (_, layout) => {
    const act = () => parseTentsSolvedLayout(layout);

    expect(act).toThrow(RangeError);
  });
});

describe("assertTentsBoard", () => {
  const { board } = parseTentsSolvedLayout(["TA.", "...", "AT."]);
  const invalidCases: [string, TentsBoard][] = [
    ["マスの数が合わない", { ...board, squares: board.squares.slice(1) }],
    ["行の数字が足りない", { ...board, rowTentCounts: [1, 0] }],
    ["負の数字のある", { ...board, columnTentCounts: [1, 1, -1] }],
  ];

  test.each(invalidCases)("%s 盤面を拒否すること", (_, invalid) => {
    const act = () => assertTentsBoard(invalid);

    expect(act).toThrow(RangeError);
  });
});

describe("countTentsByLine", () => {
  const placements = ["tent", "grass", "tent", null] as const;

  test("張らない印を除いて、行と列ごとにテントを数えること", () => {
    const result = countTentsByLine(2, placements);

    expect(result).toEqual({
      rowTentCounts: [1, 1],
      columnTentCounts: [2, 0],
    });
  });
});

describe("listTentsAdjacentIndices", () => {
  const cases = [
    ["隅のマス", 0, [3, 1]],
    ["辺のマス", 1, [4, 0, 2]],
    ["中央のマス", 4, [1, 7, 3, 5]],
  ] as const;

  test.each(cases)(
    "%s の上下左右にある盤面の中のマスを返すこと",
    (_, cellIndex, expected) => {
      const result = listTentsAdjacentIndices(3, cellIndex);

      expect(result).toEqual(expected);
    },
  );
});

describe("listTentsSurroundingIndices", () => {
  const cases = [
    ["隅のマス", 0, [1, 3, 4]],
    ["辺のマス", 5, [1, 2, 4, 7, 8]],
    ["中央のマス", 4, [0, 1, 2, 3, 5, 6, 7, 8]],
  ] as const;

  test.each(cases)(
    "%s の斜めを含むまわりにある盤面の中のマスを返すこと",
    (_, cellIndex, expected) => {
      const result = listTentsSurroundingIndices(3, cellIndex);

      expect(result.sort()).toEqual(expected);
    },
  );
});
