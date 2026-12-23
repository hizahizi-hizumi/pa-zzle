import {
  arrangePackingPuzzles,
  describePackingPuzzleAppearance,
  isDuplicatePackingPuzzle,
} from "./packing-puzzle-pool-arrangement";

const grid = "AAAB#/AABBB/CC##D/CCDDD";

describe("describePackingPuzzleAppearance", () => {
  test("辺に触れる欠けを除いて、穴をまとまりの数で数えること", () => {
    const { closedCellCount, holeCount } = describePackingPuzzleAppearance(
      "AAAB#/AABBB/C##BD/C##DD/CCCDD",
    );

    expect({ closedCellCount, holeCount }).toEqual({
      closedCellCount: 5,
      holeCount: 1,
    });
  });
});

describe("isDuplicatePackingPuzzle", () => {
  const cases = [
    ["切り分けが違っても、裏返すと枠が重なる", "#AAAB/CCABB/C##BD/CDDDD", true],
    ["枠が1マス移っただけで、ピースも同じ", "AAAB#/AABBB/CC#D#/CCDDD", true],
    ["枠の広さが違う", "AAAB/AABB/CCBB/CCDD/DDDD", false],
  ] as const;

  test.each(cases)("%s問題かを判定すること", (_, otherGrid, expected) => {
    const duplicate = isDuplicatePackingPuzzle(
      describePackingPuzzleAppearance(grid),
      describePackingPuzzleAppearance(otherGrid),
    );

    expect(duplicate).toBe(expected);
  });
});

describe("arrangePackingPuzzles", () => {
  const [base, similar, different, wide] = [
    grid,
    "AAAB#/AABBB/CC#D#/CCDDD",
    "AAAA#/BCCCC/BBBDC/##DDD",
    "AAAABB/CCCABB/#CCDDD/EEEEDD",
  ].map(describePackingPuzzleAppearance);

  test("広さの組を順に回し、同じ組の中では直前と似ていない問題を先に出すこと", () => {
    const arranged = arrangePackingPuzzles([
      [base!, similar!, different!],
      [wide!],
    ]);

    expect(arranged).toEqual([base, wide, different, similar]);
  });
});
