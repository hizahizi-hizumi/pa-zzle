import {
  assertNumberSnakeBoard,
  findSurroundingNumberSnakeNumbers,
  getNumberSnakeCellDistance,
  listUnplacedNumberSnakeNumbers,
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";

describe("parseNumberSnakeBoard", () => {
  test("空白で区切った数字と . から、行優先の見えている数字を作ること", () => {
    const board = parseNumberSnakeBoard(["1 . 3", ". . .", "7 . 9"]);

    expect(board).toEqual({
      size: 3,
      givens: [1, null, 3, null, null, null, 7, null, 9],
    });
  });
});

describe("assertNumberSnakeBoard", () => {
  const invalidCases = [
    ["1の見えていない", 2, [null, 2, null, 4]],
    ["最後の数字の見えていない", 2, [1, null, 3, null]],
    ["同じ数字が2つある", 2, [1, 1, null, 4]],
    ["最後の数字より大きい数字のある", 2, [1, 5, null, 4]],
    ["マスの数が一辺と合わない", 3, [1, null, null, 9]],
    ["一辺が1マスの", 1, [1]],
  ] as const;

  test.each(invalidCases)("%s盤面を拒否すること", (_, size, givens) => {
    const act = () => assertNumberSnakeBoard({ size, givens });

    expect(act).toThrow(RangeError);
  });
});

describe("getNumberSnakeCellDistance", () => {
  const cases = [
    ["横の隣", 0, 1, 1],
    ["縦の隣", 0, 3, 1],
    ["斜めの隣", 4, 8, 1],
    ["行の端と次の行の頭", 2, 3, 2],
    ["同じマス", 4, 4, 0],
  ] as const;

  test.each(cases)(
    "3×3 の%sまでの移る回数を返すこと",
    (_, cellIndex, otherCellIndex, expected) => {
      const distance = getNumberSnakeCellDistance(3, cellIndex, otherCellIndex);

      expect(distance).toBe(expected);
    },
  );
});

describe("listUnplacedNumberSnakeNumbers", () => {
  test("盤面に無い数字を小さい順に返すこと", () => {
    const unplaced = listUnplacedNumberSnakeNumbers(
      parseNumberSnakeNumbers(["9 . 3", "5 . .", "1 . ."]),
    );

    expect(unplaced).toEqual([2, 4, 6, 7, 8]);
  });
});

describe("findSurroundingNumberSnakeNumbers", () => {
  const numbers = parseNumberSnakeNumbers([". . 3", "5 . 7", "9 . ."]);
  const cases = [
    ["間にある", 6, { before: 5, after: 7 }],
    ["離れた数字の間にある", 4, { before: 3, after: 5 }],
    ["前に数字の無い", 1, { before: null, after: 3 }],
  ] as const;

  test.each(cases)(
    "%s数字の、前と後ろでいちばん近い数字を返すこと",
    (_, number, expected) => {
      const surrounding = findSurroundingNumberSnakeNumbers(numbers, number);

      expect(surrounding).toEqual(expected);
    },
  );
});
