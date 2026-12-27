import {
  formatLightUpBoard,
  listLightUpNeighborIndices,
  listLightUpSightIndices,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";

describe("parseLightUpBoard", () => {
  const rows = [".#", "2."];
  const unknownNotationRows = [".5", ".."];
  const unevenRows = ["...", ".."];
  const singleCellRows = ["."];

  test("記法の .・#・数字を白いマス・数字の無い黒いマス・数字のある黒いマスへ読み替えること", () => {
    const result = parseLightUpBoard(rows);

    expect(result).toEqual({
      size: 2,
      squares: [
        { kind: "white" },
        { kind: "black", clue: null },
        { kind: "black", clue: 2 },
        { kind: "white" },
      ],
    });
  });

  test("未知の記法を拒否すること", () => {
    const act = () => parseLightUpBoard(unknownNotationRows);

    expect(act).toThrow(RangeError);
  });

  test("行の長さが一辺と違う盤面を拒否すること", () => {
    const act = () => parseLightUpBoard(unevenRows);

    expect(act).toThrow(RangeError);
  });

  test("一辺が1マスの盤面を拒否すること", () => {
    const act = () => parseLightUpBoard(singleCellRows);

    expect(act).toThrow(RangeError);
  });
});

describe("formatLightUpBoard", () => {
  const rows = ["0#.", "..4", "1.#"];
  const board = parseLightUpBoard(rows);

  test("読み込んだ記法と同じ行に戻すこと", () => {
    const result = formatLightUpBoard(board);

    expect(result).toEqual(rows);
  });
});

describe("listLightUpNeighborIndices", () => {
  const cases = [
    ["隅のマス", 0, [3, 1]],
    ["辺のマス", 1, [4, 0, 2]],
    ["中央のマス", 4, [1, 7, 3, 5]],
  ] as const;

  test.each(cases)(
    "%s に上下左右で接する盤面の中のマスを返すこと",
    (_, cellIndex, expected) => {
      const result = listLightUpNeighborIndices(3, cellIndex);

      expect(result).toEqual(expected);
    },
  );
});

describe("listLightUpSightIndices", () => {
  const board = parseLightUpBoard(["..#.", "....", "#...", "...."]);

  const cases = [
    ["黒いマスの手前で止まること", 1, [5, 9, 13, 0]],
    ["盤面の端まで届くこと", 5, [1, 9, 13, 4, 6, 7]],
    ["黒いマスからは見えないこと", 2, []],
  ] as const;

  test.each(cases)("%s", (_, cellIndex, expected) => {
    const result = listLightUpSightIndices(board, cellIndex);

    expect(result).toEqual(expected);
  });
});
