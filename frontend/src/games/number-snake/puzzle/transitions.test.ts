import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  advanceNumberSnakeTrace,
  chooseNumberSnakeTraceStep,
  continuesToSmallerNumberSnakeNumber,
  findNumberBlockingNumberSnakeTrace,
  findNumberSnakeNumberAfterPlacing,
  findNumberSnakeNumberNear,
  placeNumberSnakeNumber,
  removeNumberSnakeNumber,
} from "@/games/number-snake/puzzle/transitions";

const board = parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."]);
const numbers = parseNumberSnakeNumbers(["1 3 4", ". 2 .", "9 . ."]);

describe("placeNumberSnakeNumber", () => {
  test("空いているマスに数字を置くこと", () => {
    const placed = placeNumberSnakeNumber(board, numbers, 5, 5);

    expect(placed).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". 2 5", "9 . ."]),
    );
  });

  test("別のマスにある数字を、置いてある数字と置き換えて移すこと", () => {
    const placed = placeNumberSnakeNumber(board, numbers, 1, 2);

    expect(placed).toEqual(
      parseNumberSnakeNumbers(["1 2 4", ". . .", "9 . ."]),
    );
  });

  const rejectedCases = [
    ["最初から見えている数字のマス", 2, 5],
    ["最初から見えている数字", 3, 4],
    ["同じ数字のあるマス", 1, 3],
    ["最後の数字より大きい数字", 3, 10],
    ["盤面の外のマス", 9, 5],
  ] as const;

  test.each(rejectedCases)(
    "%sには何も置かず、受け取った盤面をそのまま返すこと",
    (_, cellIndex, number) => {
      const placed = placeNumberSnakeNumber(board, numbers, cellIndex, number);

      expect(placed).toBe(numbers);
    },
  );
});

describe("removeNumberSnakeNumber", () => {
  test("置いた数字を外すこと", () => {
    const removed = removeNumberSnakeNumber(board, numbers, 4);

    expect(removed).toEqual(
      parseNumberSnakeNumbers(["1 3 4", ". . .", "9 . ."]),
    );
  });

  const rejectedCases = [
    ["最初から見えている数字", 0],
    ["空いているマス", 3],
  ] as const;

  test.each(rejectedCases)("%sは外さないこと", (_, cellIndex) => {
    const removed = removeNumberSnakeNumber(board, numbers, cellIndex);

    expect(removed).toBe(numbers);
  });
});

describe("findNumberSnakeNumberAfterPlacing", () => {
  const cases = [
    ["次の数字", ["1 . 4", ". . .", "9 . ."], 4, 5],
    ["次が置いてあるときの、1つ前の数字", ["1 . .", "7 . 6", "9 . ."], 6, 5],
    [
      "前後とも置いてあるときの、先でいちばん近い数字",
      ["1 3 4", "5 2 .", "9 . ."],
      4,
      6,
    ],
    [
      "先に無いときの、残りでいちばん小さい数字",
      ["1 . 4", ". 2 6", "9 8 7"],
      8,
      3,
    ],
    ["全部置いたときの無し", ["1 3 4", "8 2 5", "9 7 6"], 4, null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, rows, placed, expected) => {
    const next = findNumberSnakeNumberAfterPlacing(
      parseNumberSnakeNumbers(rows),
      placed,
    );

    expect(next).toBe(expected);
  });
});

describe("findNumberSnakeNumberNear", () => {
  const cases = [
    ["大きい方で、いちばん近い数字", ["1 . 4", ". 2 6", "9 . ."], 4, 1, 5],
    [
      "大きい方に無いときの、小さい方でいちばん近い数字",
      ["1 . 4", "7 2 6", "9 8 ."],
      9,
      1,
      5,
    ],
    ["小さい方で、いちばん近い数字", ["1 . .", ". 2 6", "9 . ."], 6, -1, 5],
    [
      "小さい方に無いときの、大きい方でいちばん近い数字",
      ["1 3 4", ". 2 6", "9 . ."],
      4,
      -1,
      5,
    ],
    ["全部置いたときの無し", ["1 3 4", "8 2 5", "9 7 6"], 4, 1, null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, rows, from, step, expected) => {
    const next = findNumberSnakeNumberNear(
      parseNumberSnakeNumbers(rows),
      from,
      step,
    );

    expect(next).toBe(expected);
  });
});

describe("chooseNumberSnakeTraceStep", () => {
  const cases = [
    ["1つ前の数字を選んでいれば、小さい方", ["1 . .", ". 6 .", "9 . ."], 5, -1],
    ["次の数字を選んでいれば、大きい方", ["1 . .", ". 6 .", "9 . ."], 7, 1],
    [
      "離れた数字を選んでいて前後とも空いていれば、大きい方",
      ["1 . .", ". 6 .", "9 . ."],
      2,
      1,
    ],
    [
      "離れた数字を選んでいて次だけが置いてあれば、小さい方",
      ["1 . .", "7 6 .", "9 . ."],
      8,
      -1,
    ],
  ] as const;

  test.each(cases)("%sへ進むこと", (_, rows, selectedNumber, expected) => {
    const step = chooseNumberSnakeTraceStep(
      parseNumberSnakeNumbers(rows),
      6,
      selectedNumber,
    );

    expect(step).toBe(expected);
  });
});

describe("advanceNumberSnakeTrace", () => {
  const start = parseNumberSnakeNumbers(["1 . 4", ". . .", "9 . ."]);

  test("斜めの隣の空いているマスに次の数字を置いて、先端を進めること", () => {
    const result = advanceNumberSnakeTrace(
      board,
      start,
      { number: 1, cellIndex: 0 },
      4,
      1,
    );

    expect(result).toEqual({
      numbers: parseNumberSnakeNumbers(["1 . 4", ". 2 .", "9 . ."]),
      head: { number: 2, cellIndex: 4 },
    });
  });

  test("小さい方へなぞると、1つ前の数字を置いて先端を進めること", () => {
    const result = advanceNumberSnakeTrace(
      board,
      start,
      { number: 9, cellIndex: 6 },
      7,
      -1,
    );

    expect(result).toEqual({
      numbers: parseNumberSnakeNumbers(["1 . 4", ". . .", "9 8 ."]),
      head: { number: 8, cellIndex: 7 },
    });
  });

  test("次の数字のあるマスへは、盤面を変えずに進むこと", () => {
    const result = advanceNumberSnakeTrace(
      board,
      numbers,
      { number: 3, cellIndex: 1 },
      2,
      1,
    );

    expect(result.numbers).toBe(numbers);
    expect(result.head).toEqual({ number: 4, cellIndex: 2 });
  });

  const stoppedCases = [
    ["隣でないマス", { number: 1, cellIndex: 0 }, 5, 1],
    ["違う数字のあるマス", { number: 4, cellIndex: 2 }, 1, 1],
    ["次の数字がほかのマスにあるとき", { number: 1, cellIndex: 0 }, 3, 1],
    ["最後の数字の先", { number: 9, cellIndex: 6 }, 7, 1],
    ["1 より小さい数字", { number: 1, cellIndex: 0 }, 3, -1],
  ] as const;

  test.each(stoppedCases)("%sへは進まないこと", (_, head, cellIndex, step) => {
    const result = advanceNumberSnakeTrace(
      board,
      numbers,
      head,
      cellIndex,
      step,
    );

    expect(result).toEqual({ numbers, head });
  });
});

describe("continuesToSmallerNumberSnakeNumber", () => {
  const cases = [
    ["1つ小さい数字を置いたとき", ["1 . .", "8 . .", "9 . ."], 9, 8, true],
    [
      "間に置いてある数字だけを飛ばしたとき",
      ["1 . .", "8 6 .", "9 7 ."],
      8,
      6,
      true,
    ],
    [
      "間にまだ置いていない数字があるとき",
      ["1 . .", "8 6 .", "9 . ."],
      8,
      6,
      false,
    ],
    ["大きい数字を置いたとき", ["1 . .", "8 6 .", "9 7 ."], 6, 8, false],
  ] as const;

  test.each(cases)(
    "%s、小さい方へ続けているかを返すこと",
    (_, rows, previousPlaced, placed, expected) => {
      const continues = continuesToSmallerNumberSnakeNumber(
        parseNumberSnakeNumbers(rows),
        previousPlaced,
        placed,
      );

      expect(continues).toBe(expected);
    },
  );
});

describe("findNumberBlockingNumberSnakeTrace", () => {
  const head = { number: 2, cellIndex: 4 };
  const cases = [
    ["続く数字がほかのマスにあれば、その数字", ["1 . 3", ". 2 .", "9 . ."], 3],
    ["続く数字がまだ無ければ、無し", ["1 . .", ". 2 .", "9 . ."], null],
    ["入るマスに数字があれば、無し", ["1 6 3", ". 2 .", "9 . ."], null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, rows, expected) => {
    const blocking = findNumberBlockingNumberSnakeTrace(
      board,
      parseNumberSnakeNumbers(rows),
      head,
      1,
      1,
    );

    expect(blocking).toBe(expected);
  });
});
