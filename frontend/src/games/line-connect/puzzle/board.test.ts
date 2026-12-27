import {
  areLineConnectCellsAdjacent,
  assertLineConnectBoard,
  findLineConnectTerminalLine,
  formatLineConnectBoard,
  getLineConnectNeighborCell,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";

const rows = ["A..", "B.A", "..B", "..."];
const board = parseLineConnectBoard(rows);

describe("parseLineConnectBoard", () => {
  test("行の数と幅から縦横の違う盤面を作り、文字の順に丸の組を並べること", () => {
    const parsed = parseLineConnectBoard(rows);

    expect(parsed).toEqual({
      width: 3,
      height: 4,
      pairs: [
        [0, 5],
        [3, 8],
      ],
    });
  });

  const invalidCases = [
    ["幅のそろわない行", ["A.", "A"]],
    ["知らない文字", ["A?", "A."]],
    ["丸が1つだけの線", ["A.", ".."]],
    ["丸が3つある線", ["AA", "A."]],
    ["飛ばした文字", ["A.C", "A.C"]],
    ["丸の無い盤面", ["..", ".."]],
  ] as const;

  test.each(invalidCases)("%sを拒むこと", (_, invalidRows) => {
    const act = () => parseLineConnectBoard(invalidRows);

    expect(act).toThrow(RangeError);
  });
});

describe("formatLineConnectBoard", () => {
  test("盤面を、読み取る前の行に戻すこと", () => {
    const formatted = formatLineConnectBoard(board);

    expect(formatted).toEqual(rows);
  });
});

describe("assertLineConnectBoard", () => {
  const invalidCases = [
    ["盤面の外の丸", { width: 2, height: 2, pairs: [[0, 4]] }],
    ["整数でない辺", { width: 1.5, height: 2, pairs: [[0, 1]] }],
  ] as const;

  test.each(invalidCases)("%sを拒むこと", (_, invalidBoard) => {
    const act = () => assertLineConnectBoard(invalidBoard);

    expect(act).toThrow(RangeError);
  });
});

describe("getLineConnectNeighborCell", () => {
  const cases = [
    ["上", 4, "up", 1],
    ["右", 4, "right", 5],
    ["下", 4, "down", 7],
    ["左", 4, "left", 3],
    ["行の右端から右", 5, "right", null],
    ["行の左端から左", 3, "left", null],
    ["下の端から下", 10, "down", null],
    ["上の端から上", 1, "up", null],
  ] as const;

  test.each(cases)("%sの隣のマスを返すこと", (_, cell, direction, expected) => {
    const neighbor = getLineConnectNeighborCell(board, cell, direction);

    expect(neighbor).toBe(expected);
  });
});

describe("areLineConnectCellsAdjacent", () => {
  const cases = [
    ["上下に並ぶマス", 1, 4, true],
    ["斜めのマス", 0, 4, false],
    ["行をまたいで番号が続くマス", 2, 3, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, left, right, expected) => {
    const adjacent = areLineConnectCellsAdjacent(board, left, right);

    expect(adjacent).toBe(expected);
  });
});

describe("findLineConnectTerminalLine", () => {
  const cases = [
    ["2組目の丸", 8, 1],
    ["丸の無いマス", 4, null],
  ] as const;

  test.each(cases)("%sの線の番号を返すこと", (_, cell, expected) => {
    const line = findLineConnectTerminalLine(board, cell);

    expect(line).toBe(expected);
  });
});
