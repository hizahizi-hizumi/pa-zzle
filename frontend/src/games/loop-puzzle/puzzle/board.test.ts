import {
  formatLoopPuzzleBoard,
  parseLoopPuzzleBoard,
} from "@/games/loop-puzzle/puzzle/board";

describe("parseLoopPuzzleBoard", () => {
  const rows = ["3.0", "12."];

  test("数字の並びから盤面を作り、数字の無いマスを null にすること", () => {
    const board = parseLoopPuzzleBoard(rows);

    expect(board).toEqual({
      columns: 3,
      rows: 2,
      clues: [3, null, 0, 1, 2, null],
    });
  });

  test("formatLoopPuzzleBoard で元の並びへ戻ること", () => {
    const formatted = formatLoopPuzzleBoard(parseLoopPuzzleBoard(rows));

    expect(formatted).toEqual(rows);
  });

  test.each([
    ["長さのそろわない行", ["3.0", "12"]],
    ["空の盤面", []],
    ["4 の数字", ["34"]],
    ["知らない記号", ["3x"]],
  ])("%s を拒否すること", (_, invalidRows) => {
    const act = () => parseLoopPuzzleBoard(invalidRows);

    expect(act).toThrow(RangeError);
  });
});
