import {
  countTsumeReversiCells,
  createTsumeReversiCellSet,
  hasTsumeReversiCell,
  intersectsTsumeReversiCellSet,
  isEmptyTsumeReversiCellSet,
  listTsumeReversiCells,
  subtractTsumeReversiCellSet,
  toTsumeReversiCellSetKey,
  uniteTsumeReversiCellSets,
} from "@/games/tsume-reversi/puzzle/cell-set";

/** 上3行と下3行の境目をまたぐマス。 */
const borderCells = [0, 17, 18, 35];
const border = createTsumeReversiCellSet(borderCells);
const added = createTsumeReversiCellSet([1, 18]);
const removed = createTsumeReversiCellSet([17, 18, 30]);
const distinctSets = [
  [],
  [0],
  [17],
  [18],
  [35],
  [0, 18],
  [17, 35],
  borderCells,
].map(createTsumeReversiCellSet);

describe("TsumeReversiCellSet", () => {
  test("入れたマスだけを、番号の小さい順に取り出せること", () => {
    const cells = listTsumeReversiCells(border);
    const count = countTsumeReversiCells(border);

    expect(cells).toEqual(borderCells);
    expect(count).toBe(borderCells.length);
  });

  const memberCases = [
    ["上半分の最後のマスを含む", 17, true],
    ["下半分の最初のマスを含む", 18, true],
    ["入れていない隣のマスを含まない", 16, false],
    ["入れていない下半分のマスを含まない", 19, false],
  ] as const;

  test.each(memberCases)("%sこと", (_, cellIndex, expected) => {
    const has = hasTsumeReversiCell(border, cellIndex);

    expect(has).toBe(expected);
  });

  test("合わせると両方のマスを持ち、除くと除いたマスだけが無くなること", () => {
    const united = uniteTsumeReversiCellSets(border, added);
    const subtracted = subtractTsumeReversiCellSet(united, removed);

    expect(listTsumeReversiCells(united)).toEqual([0, 1, 17, 18, 35]);
    expect(listTsumeReversiCells(subtracted)).toEqual([0, 1, 35]);
  });

  const intersectionCases = [
    ["上半分で重なる", [17, 20], true],
    ["下半分で重なる", [3, 35], true],
    ["重ならない", [1, 34], false],
  ] as const;

  test.each(intersectionCases)(
    "%s集まりとの重なりを見分けること",
    (_, cells, expected) => {
      const intersects = intersectsTsumeReversiCellSet(
        border,
        createTsumeReversiCellSet(cells),
      );

      expect(intersects).toBe(expected);
    },
  );

  const emptinessCases = [
    ["マスが無ければ、空", [], true],
    ["下半分にだけマスがあれば、空でない", [35], false],
  ] as const;

  test.each(emptinessCases)("%sとみなすこと", (_, cells, expected) => {
    const empty = isEmptyTsumeReversiCellSet(createTsumeReversiCellSet(cells));

    expect(empty).toBe(expected);
  });

  test("違う集まりに、違う数を返すこと", () => {
    const keys = distinctSets.map(toTsumeReversiCellSetKey);

    expect(new Set(keys).size).toBe(distinctSets.length);
  });
});
