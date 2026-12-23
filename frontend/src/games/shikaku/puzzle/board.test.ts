import {
  createShikakuRectangleBetweenCells,
  doShikakuRectanglesOverlap,
  formatShikakuBoard,
  isShikakuRectangleInsideBoard,
  listShikakuRectangleCellIndices,
  parseShikakuBoard,
} from "@/games/shikaku/puzzle/board";

describe("parseShikakuBoard", () => {
  test("行と列の数が違う盤面の . と1桁の数字と英字を、数字の無いマスと数字へ読み替えること", () => {
    const result = parseShikakuBoard([".2c", "..."]);

    expect(result).toEqual({
      rows: 2,
      columns: 3,
      clues: [null, 2, 12, null, null, null],
    });
  });

  const invalidCases = [
    ["未知の記法", [".0", ".."]],
    ["長さの違う行", ["...", ".."]],
    ["1行だけ", ["..."]],
    ["行が無い", []],
  ] as const;

  test.each(invalidCases)("%s の盤面を拒否すること", (_, rows) => {
    const act = () => parseShikakuBoard(rows);

    expect(act).toThrow(RangeError);
  });
});

describe("formatShikakuBoard", () => {
  const rows = ["a..", "..o"];
  const board = parseShikakuBoard(rows);

  test("読み込んだ記法と同じ行に戻すこと", () => {
    const result = formatShikakuBoard(board);

    expect(result).toEqual(rows);
  });
});

describe("createShikakuRectangleBetweenCells", () => {
  const board = { columns: 5 };
  const expected = { top: 1, left: 1, height: 2, width: 3 };

  const cases = [
    ["左上から右下", 6, 13],
    ["右下から左上", 13, 6],
    ["右上から左下", 8, 11],
    ["左下から右上", 11, 8],
  ] as const;

  test.each(cases)(
    "%s へ結んでも同じ四角にすること",
    (_, cellIndex, oppositeCellIndex) => {
      const result = createShikakuRectangleBetweenCells(
        board,
        cellIndex,
        oppositeCellIndex,
      );

      expect(result).toEqual(expected);
    },
  );
});

describe("listShikakuRectangleCellIndices", () => {
  test("四角の中のマスを行優先で並べること", () => {
    const result = listShikakuRectangleCellIndices(
      { columns: 5 },
      { top: 1, left: 1, height: 2, width: 3 },
    );

    expect(result).toEqual([6, 7, 8, 11, 12, 13]);
  });
});

describe("isShikakuRectangleInsideBoard", () => {
  const board = parseShikakuBoard(["...", "...", "...", "..."]);

  const cases = [
    ["盤面と同じ大きさ", { top: 0, left: 0, height: 4, width: 3 }, true],
    ["右へはみ出す", { top: 0, left: 1, height: 1, width: 3 }, false],
    ["下へはみ出す", { top: 1, left: 0, height: 4, width: 1 }, false],
    ["左上へはみ出す", { top: -1, left: 0, height: 2, width: 1 }, false],
  ] as const;

  test.each(cases)("%s 四角を判定すること", (_, rectangle, expected) => {
    const result = isShikakuRectangleInsideBoard(board, rectangle);

    expect(result).toBe(expected);
  });
});

describe("doShikakuRectanglesOverlap", () => {
  const rectangle = { top: 1, left: 1, height: 2, width: 2 };

  const cases = [
    ["角の1マスで重なる", { top: 2, left: 2, height: 2, width: 2 }, true],
    ["右の辺で接する", { top: 1, left: 3, height: 2, width: 1 }, false],
    ["下の辺で接する", { top: 3, left: 1, height: 1, width: 2 }, false],
    ["全部を囲む", { top: 0, left: 0, height: 4, width: 4 }, true],
  ] as const;

  test.each(cases)("%s 四角との重なりを判定すること", (_, other, expected) => {
    const result = doShikakuRectanglesOverlap(rectangle, other);

    expect(result).toBe(expected);
  });
});
