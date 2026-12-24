import {
  assertPackingPuzzleProblem,
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  isCurrentPackingPuzzleProblemIdentity,
  isPackingPuzzleRecordedProblemIdentity,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
  parsePackingPuzzleGrid,
} from "@/games/packing-puzzle/problem/problem";
import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";

function createIdentity(
  seed: string,
  initialRotations: readonly number[],
): PackingPuzzleProblemIdentity {
  return {
    generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
    seed,
    conditions: { initialRotations },
  };
}

const grid = "AAAB#/AABBB/DD##C/DDCCC";
const identity = createIdentity(grid, [3, 2, 1, 0]);

describe("parsePackingPuzzleGrid", () => {
  test("文字のあるマスを枠の開いた所とし、記号の順にピースの形と置き場所を読むこと", () => {
    const { frame, pieces } = parsePackingPuzzleGrid("#AA/BAA/BBB");

    expect(frame).toEqual({
      rowCount: 3,
      columnCount: 3,
      openCells: [false, true, true, true, true, true, true, true, true],
    });
    expect(pieces.map(({ position }) => position)).toEqual([
      { row: 0, column: 1 },
      { row: 1, column: 0 },
    ]);
    expect(pieces.map(({ shape }) => shape.cells.length)).toEqual([4, 4]);
  });

  const invalidCases = [
    ["行の長さが違う格子", "AAAA/BBB"],
    ["記号が飛んでいる格子", "AAAA/CCCC"],
    ["決めていない文字のある格子", "AAAA/bbbb"],
    ["空の格子", ""],
  ] as const;

  test.each(invalidCases)("%sを拒否すること", (_, invalidGrid) => {
    const act = () => parsePackingPuzzleGrid(invalidGrid);

    expect(act).toThrow(RangeError);
  });
});

describe("assertPackingPuzzleProblem", () => {
  function parseProblem(rows: string) {
    const { frame, pieces } = parsePackingPuzzleGrid(rows);
    return { frame, pieces: pieces.map(({ shape }) => shape) };
  }
  const problem = parseProblem(grid);

  test("4〜6マスのつながった違う形のピースで枠がちょうど埋まる問題を受け付けること", () => {
    const act = () => assertPackingPuzzleProblem(problem);

    expect(act).not.toThrow();
  });

  const invalidCases = [
    ["ピースが1個も無い問題", parseProblem("##/##")],
    ["3マスのピースがある問題", parseProblem("AAAB/BBB#")],
    ["7マスのピースがある問題", parseProblem("AAAAAAA/BBBB###")],
    ["つながっていないピースがある問題", parseProblem("AABB/BBAA")],
    ["回すと重なるピースが2つある問題", parseProblem("AAAB/ABBB")],
    ["一辺が8マスを超える枠の問題", parseProblem("AAAA#BBBB")],
    [
      "ピースのマスが枠より少ない問題",
      { ...problem, pieces: problem.pieces.slice(1) },
    ],
  ] as const;

  test.each(invalidCases)("%sを拒否すること", (_, invalidProblem) => {
    const act = () => assertPackingPuzzleProblem(invalidProblem);

    expect(act).toThrow(RangeError);
  });
});

describe("createPackingPuzzleProblem", () => {
  test("答えの形を、始めの向きまで時計回りに回した形で渡すこと", () => {
    const { pieces } = createPackingPuzzleProblem(identity);

    expect(pieces[2]).toEqual({
      rowCount: 3,
      columnCount: 2,
      cells: [
        { row: 0, column: 0 },
        { row: 1, column: 0 },
        { row: 2, column: 0 },
        { row: 2, column: 1 },
      ],
    });
  });
});

describe("createPackingPuzzleSolution", () => {
  test("始めの向きの問題を完成させる、向きと置き場所を返すこと", () => {
    const solution = createPackingPuzzleSolution(identity);

    expect(
      isPackingPuzzleSolved(createPackingPuzzleProblem(identity), solution),
    ).toBe(true);
  });
});

describe("isCurrentPackingPuzzleProblemIdentity", () => {
  const cases = [
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["問題として成り立たない格子", createIdentity("AAAB/BBB#", [1, 1]), false],
    ["始めの向きの数がピースと違う", createIdentity(grid, [3, 2, 1]), false],
    ["そのピースに無い始めの向き", createIdentity(grid, [3, 2, 1, 1]), false],
    ["回さずに解ける始めの向き", createIdentity(grid, [0, 0, 0, 0]), false],
    ["始めの向きの無い identity", { ...identity, conditions: {} }, false],
    ["オブジェクトでない値", null, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const result = isCurrentPackingPuzzleProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isPackingPuzzleRecordedProblemIdentity", () => {
  const olderIdentity = {
    generatorVersion: "0",
    seed: "packing-puzzle-older",
    conditions: {},
  };

  test("版の違う identity も、版と seed があれば記録の identity として読むこと", () => {
    const result = isPackingPuzzleRecordedProblemIdentity(olderIdentity);

    expect(result).toBe(true);
  });
});
