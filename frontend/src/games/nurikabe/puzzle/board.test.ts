import {
  createInitialNurikabeBoard,
  formatNurikabeClueRows,
  listNurikabeBlockCorners,
  listNurikabeNeighbors,
  parseNurikabeClueRows,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";

describe("parseNurikabeClueRows", () => {
  const rows = ["1..", ".a.", "..z"];
  const unknownNotationRows = ["1.#", "..."];
  const zeroClueRows = ["0.", ".."];
  const unevenRows = ["1..", ".."];

  test("空白を null に、数字を36進1文字から読むこと", () => {
    const result = parseNurikabeClueRows(rows);

    expect(result).toEqual({
      width: 3,
      height: 3,
      clues: [1, null, null, null, 10, null, null, null, 35],
    });
  });

  test("問題の記法に無い文字を拒否すること", () => {
    const act = () => parseNurikabeClueRows(unknownNotationRows);

    expect(act).toThrow(RangeError);
  });

  test("0 の数字を拒否すること", () => {
    const act = () => parseNurikabeClueRows(zeroClueRows);

    expect(act).toThrow(RangeError);
  });

  test("幅のそろわない行を拒否すること", () => {
    const act = () => parseNurikabeClueRows(unevenRows);

    expect(act).toThrow(RangeError);
  });
});

describe("formatNurikabeClueRows", () => {
  const rows = ["3..", ".b.", "..1"];
  const clueGrid = parseNurikabeClueRows(rows);

  test("数字の無いマスを . に、数字を36進1文字にして、読んだ行に戻すこと", () => {
    const formatted = formatNurikabeClueRows(clueGrid);

    expect(formatted).toEqual(rows);
  });
});

describe("parseNurikabePosition", () => {
  const rows = ["2#+", ".#3"];
  const unknownNotationRows = ["2#?", ".#3"];

  test("数字のマスを島に、# を海に、+ を島の印に、. を空白に読むこと", () => {
    const result = parseNurikabePosition(rows);

    expect(result).toEqual({
      clueGrid: { width: 3, height: 2, clues: [2, null, null, null, null, 3] },
      board: {
        width: 3,
        height: 2,
        cells: ["island", "sea", "island", "blank", "sea", "island"],
      },
    });
  });

  test("盤面の記法に無い文字を拒否すること", () => {
    const act = () => parseNurikabePosition(unknownNotationRows);

    expect(act).toThrow(RangeError);
  });
});

describe("createInitialNurikabeBoard", () => {
  const clueGrid = parseNurikabeClueRows(["2.", ".1"]);

  test("数字のマスを島に、ほかのマスを空白にすること", () => {
    const result = createInitialNurikabeBoard(clueGrid);

    expect(result).toEqual({
      width: 2,
      height: 2,
      cells: ["island", "blank", "blank", "island"],
    });
  });
});

describe("listNurikabeNeighbors", () => {
  const cases = [
    ["左上の角", 0, [4, 1]],
    ["上の辺", 1, [5, 0, 2]],
    ["内側", 5, [1, 9, 4, 6]],
    ["右下の角", 11, [7, 10]],
  ] as const;

  test.each(cases)(
    "4列3行の盤で、%sのマスの縦横の隣だけを返すこと",
    (_, cellIndex, expected) => {
      const result = listNurikabeNeighbors(4, 3, cellIndex);

      expect(result).toEqual(expected);
    },
  );
});

describe("listNurikabeBlockCorners", () => {
  test("右端の列と下端の行を除いたマスを、2×2の左上として返すこと", () => {
    const result = listNurikabeBlockCorners(3, 3);

    expect(result).toEqual([0, 1, 3, 4]);
  });
});
