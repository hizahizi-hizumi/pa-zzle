import {
  createInitialFleetPuzzleMarks,
  fillFleetPuzzleBlanks,
  formatFleetPuzzleBoard,
  getFleetPuzzleLineClue,
  getFleetPuzzleNeighborCell,
  hasSameFleetPuzzleMarks,
  listFleetPuzzleDiagonalCells,
  listFleetPuzzleLineCells,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";

const notation = "3x3|21|201|111|L.~......";

describe("parseFleetPuzzleBoard", () => {
  test("大きさ・船の一覧・外の数字・見えているマスを読むこと", () => {
    const result = parseFleetPuzzleBoard(notation);

    expect(result).toEqual({
      size: 3,
      fleet: [2, 1],
      rowClues: [2, 0, 1],
      columnClues: [1, 1, 1],
      givens: ["left", null, "water", null, null, null, null, null, null],
    });
  });

  const invalidCases = [
    ["正方形でない盤面", "3x2|21|201|11|L.~..."],
    ["未知の記法のマス", "3x3|21|201|111|X.~......"],
    ["数字でない外の数字", "3x3|21|2-1|111|L.~......"],
    ["マスの数が足りない盤面", "3x3|21|201|111|L.~....."],
    ["行の数字が足りない盤面", "3x3|21|21|111|L.~......"],
    ["長い順に並んでいない船の一覧", "3x3|12|201|111|L.~......"],
    ["盤面に入らない長さの船", "3x3|4|202|211|........."],
    ["合計が船のマスの数と合わない外の数字", "3x3|21|202|111|L.~......"],
  ] as const;

  test.each(invalidCases)("%s を拒否すること", (_, invalidNotation) => {
    const act = () => parseFleetPuzzleBoard(invalidNotation);

    expect(act).toThrow(RangeError);
  });
});

describe("formatFleetPuzzleBoard", () => {
  const everyGivenNotation = "3x3|321|222|222|LRTBMO~..";
  const board = parseFleetPuzzleBoard(everyGivenNotation);

  test("読み込んだ記法に戻すこと", () => {
    const result = formatFleetPuzzleBoard(board);

    expect(result).toBe(everyGivenNotation);
  });
});

describe("createInitialFleetPuzzleMarks", () => {
  const board = parseFleetPuzzleBoard(notation);

  test("見えている船と海だけが入った盤面を返すこと", () => {
    const result = createInitialFleetPuzzleMarks(board);

    expect(result).toEqual([
      "ship",
      null,
      "water",
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("fillFleetPuzzleBlanks", () => {
  test("空白だけを海にすること", () => {
    const result = fillFleetPuzzleBlanks(["ship", null, "water"]);

    expect(result).toEqual(["ship", "water", "water"]);
  });
});

describe("listFleetPuzzleLineCells", () => {
  const cases = [
    ["行", { axis: "row", index: 1 }, [3, 4, 5]],
    ["列", { axis: "column", index: 1 }, [1, 4, 7]],
  ] as const;

  test.each(cases)("%s のマスを端から順に返すこと", (_, line, expected) => {
    const result = listFleetPuzzleLineCells(3, line);

    expect(result).toEqual(expected);
  });
});

describe("getFleetPuzzleLineClue", () => {
  const board = parseFleetPuzzleBoard(notation);
  const cases = [
    ["行", { axis: "row", index: 0 }, 2],
    ["列", { axis: "column", index: 0 }, 1],
  ] as const;

  test.each(cases)("%s の数字を返すこと", (_, line, expected) => {
    const result = getFleetPuzzleLineClue(board, line);

    expect(result).toBe(expected);
  });
});

describe("getFleetPuzzleNeighborCell", () => {
  const cases = [
    ["左", 4, "left", 3],
    ["右", 4, "right", 5],
    ["上", 4, "up", 1],
    ["下", 4, "down", 7],
    ["左の縁の左", 3, "left", null],
    ["右の縁の右", 2, "right", null],
    ["上の縁の上", 1, "up", null],
    ["下の縁の下", 7, "down", null],
  ] as const;

  test.each(cases)(
    "%s のマスを返し、盤の外なら null を返すこと",
    (_, cellIndex, direction, expected) => {
      const result = getFleetPuzzleNeighborCell(3, cellIndex, direction);

      expect(result).toBe(expected);
    },
  );
});

describe("listFleetPuzzleDiagonalCells", () => {
  const cases = [
    ["中央", 4, [0, 2, 6, 8]],
    ["隅", 0, [4]],
    ["辺", 5, [1, 7]],
  ] as const;

  test.each(cases)(
    "%s のマスの斜めにある、盤の中のマスを返すこと",
    (_, cellIndex, expected) => {
      const result = listFleetPuzzleDiagonalCells(3, cellIndex);

      expect(result).toEqual(expected);
    },
  );
});

describe("hasSameFleetPuzzleMarks", () => {
  const cases = [
    ["同じ並び", ["ship", null], ["ship", null], true],
    ["1マスだけ違う並び", ["ship", null], ["ship", "water"], false],
    ["長さの違う並び", ["ship"], ["ship", null], false],
  ] as const;

  test.each(cases)("%s を見分けること", (_, left, right, expected) => {
    const result = hasSameFleetPuzzleMarks(left, right);

    expect(result).toBe(expected);
  });
});
