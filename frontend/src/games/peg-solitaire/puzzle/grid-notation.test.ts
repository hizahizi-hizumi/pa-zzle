import {
  formatPegSolitaireGrid,
  parsePegSolitaireGrid,
} from "@/games/peg-solitaire/puzzle/grid-notation";

describe("parsePegSolitaireGrid", () => {
  test("行の並びから、穴の場所とペグの有無を読むこと", () => {
    const grid = parsePegSolitaireGrid([" # ", "..#"]);

    expect(grid).toEqual({
      board: {
        rowCount: 2,
        columnCount: 3,
        holes: [
          { row: 0, column: 1 },
          { row: 1, column: 0 },
          { row: 1, column: 1 },
          { row: 1, column: 2 },
        ],
      },
      pegs: [true, false, false, true],
    });
  });

  const invalidGrids = [
    ["行が無い", []],
    ["穴が無い", ["  ", "  "]],
    ["行の長さがそろわない", ["##", "#"]],
    ["知らない文字がある", ["#.", "x."]],
  ] as const;

  test.each(invalidGrids)("%s並びを拒否すること", (_, rows) => {
    const act = () => parsePegSolitaireGrid(rows);

    expect(act).toThrow("Invalid Peg Solitaire grid");
  });
});

describe("formatPegSolitaireGrid", () => {
  test("読み戻すと同じになる行に書くこと", () => {
    const rows = [" #. ", "..##", " .# "];

    const formatted = formatPegSolitaireGrid(parsePegSolitaireGrid(rows));

    expect(formatted).toEqual(rows);
  });
});
