import {
  countPackingPuzzleOrientations,
  createPackingPuzzleShape,
  getPackingPuzzleRotationKey,
  isPackingPuzzleShapeConnected,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

function parseShape(rows: readonly string[]): PackingPuzzleShape {
  return createPackingPuzzleShape(
    rows.flatMap((line, row) =>
      Array.from(line).flatMap((notation, column) =>
        notation === "#" ? [{ row, column }] : [],
      ),
    ),
  );
}

const hook = parseShape(["#.", "#.", "##"]);
const flippedHook = parseShape([".#", ".#", "##"]);
const square = parseShape(["##", "##"]);
const bar = parseShape(["####"]);

describe("createPackingPuzzleShape", () => {
  test("離れた所のマスを、外接する四角の左上を原点に寄せて行優先で並べること", () => {
    const shape = createPackingPuzzleShape([
      { row: 5, column: 4 },
      { row: 4, column: 4 },
      { row: 4, column: 3 },
    ]);

    expect(shape).toEqual({
      rowCount: 2,
      columnCount: 2,
      cells: [
        { row: 0, column: 0 },
        { row: 0, column: 1 },
        { row: 1, column: 1 },
      ],
    });
  });
});

describe("rotatePackingPuzzleShape", () => {
  const cases = [
    ["1回で右に倒すこと", 1, parseShape(["###", "#.."])],
    ["2回で上下左右を逆にすること", 2, parseShape(["##", ".#", ".#"])],
    ["4回で元に戻すこと", 4, hook],
  ] as const;

  test.each(cases)("%s", (_, quarterTurns, expected) => {
    const rotated = rotatePackingPuzzleShape(hook, quarterTurns);

    expect(rotated).toEqual(expected);
  });
});

describe("countPackingPuzzleOrientations", () => {
  const cases = [
    ["どう回しても同じ形", square, 1],
    ["180度で元に戻る形", bar, 2],
    ["1周するまで元に戻らない形", hook, 4],
  ] as const;

  test.each(cases)("%sの向きの数を返すこと", (_, shape, expected) => {
    const count = countPackingPuzzleOrientations(shape);

    expect(count).toBe(expected);
  });
});

describe("getPackingPuzzleRotationKey", () => {
  const cases = [
    ["回すと重なる形", rotatePackingPuzzleShape(hook, 3), true],
    ["裏返さないと重ならない形", flippedHook, false],
  ] as const;

  test.each(cases)("%sを見分けること", (_, shape, expected) => {
    const same =
      getPackingPuzzleRotationKey(shape) === getPackingPuzzleRotationKey(hook);

    expect(same).toBe(expected);
  });
});

describe("isPackingPuzzleShapeConnected", () => {
  const cases = [
    ["辺でつながる形", hook, true],
    ["角だけで触れる形", parseShape(["##..", "..##"]), false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, shape, expected) => {
    const connected = isPackingPuzzleShapeConnected(shape);

    expect(connected).toBe(expected);
  });
});
