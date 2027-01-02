import {
  getTsumeReversiCellPosition,
  getTsumeReversiStone,
  hasTsumeReversiCornerStone,
  isTsumeReversiCell,
} from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

const board = parseTsumeReversiBoard(
  "B....W/....../....../..WB../....../......",
);

describe("getTsumeReversiCellPosition", () => {
  test("左上から右へ数えた番号を、行と列に直すこと", () => {
    const position = getTsumeReversiCellPosition(8);

    expect(position).toEqual({ row: 1, column: 2 });
  });
});

describe("isTsumeReversiCell", () => {
  const cases = [
    ["最初のマスは、盤のマスだ", 0, true],
    ["最後のマスは、盤のマスだ", 35, true],
    ["負の番号は、盤のマスでない", -1, false],
    ["マスの数ちょうどの番号は、盤のマスでない", 36, false],
    ["整数でない番号は、盤のマスでない", 0.5, false],
  ] as const;

  test.each(cases)("%sとみなすこと", (_, cellIndex, expected) => {
    const isCell = isTsumeReversiCell(cellIndex);

    expect(isCell).toBe(expected);
  });
});

describe("getTsumeReversiStone", () => {
  const cases = [
    ["黒の石", 21, "black"],
    ["白の石", 20, "white"],
    ["空き", 22, null],
  ] as const;

  test.each(cases)("%sのマスを見分けること", (_, cellIndex, expected) => {
    const stone = getTsumeReversiStone(board, cellIndex);

    expect(stone).toBe(expected);
  });
});

describe("hasTsumeReversiCornerStone", () => {
  const withoutWhiteCorner = parseTsumeReversiBoard(
    "B...W./W...../....../....../....../.W..W.",
  );
  const cases = [
    ["角にある", board, true],
    ["角の隣にだけある", withoutWhiteCorner, false],
  ] as const;

  test.each(cases)("白が%s盤を見分けること", (_, candidate, expected) => {
    const hasCorner = hasTsumeReversiCornerStone(candidate, "white");

    expect(hasCorner).toBe(expected);
  });
});
