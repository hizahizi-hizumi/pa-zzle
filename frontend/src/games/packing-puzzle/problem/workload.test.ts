import {
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  isPackingPuzzleWorkload,
  isPackingPuzzleWorkloadOfIdentity,
  measurePackingPuzzleHandlingWorkload,
} from "@/games/packing-puzzle/problem/workload";

// 向きの種類は A と C が4、B が2、D が1。答えの向きまでは A が3回、B が1回、C が2回。
const identity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AABB#/AAABB/C##DD/CCCDD",
  conditions: { initialRotations: [1, 1, 2, 0] },
};

describe("measurePackingPuzzleHandlingWorkload", () => {
  test("ピースの数と、答えの向きまで一方向に回す最低限の回数の合計を数えること", () => {
    const workload = measurePackingPuzzleHandlingWorkload(identity);

    expect(workload).toEqual({ pieceCount: 4, rotationCount: 6 });
  });
});

describe("isPackingPuzzleWorkload", () => {
  const workload = {
    pieceCount: 4,
    rotationCount: 6,
    lookaheadStepCount: 0,
    imaginedPlacementCount: 0,
  };
  const cases = [
    ["読みの要らない問題の量", workload, true],
    ["ピースの無い量", { ...workload, pieceCount: 0 }, false],
    ["回さずに解ける量", { ...workload, rotationCount: 0 }, false],
    [
      "読みの量を持たない量",
      { ...workload, imaginedPlacementCount: undefined },
      false,
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const result = isPackingPuzzleWorkload(value);

    expect(result).toBe(expected);
  });
});

describe("isPackingPuzzleWorkloadOfIdentity", () => {
  const reading = { lookaheadStepCount: 1, imaginedPlacementCount: 3 };
  const cases = [
    ["問題と合う量", { pieceCount: 4, rotationCount: 6, ...reading }, true],
    [
      "ピースの数が違う量",
      { pieceCount: 5, rotationCount: 6, ...reading },
      false,
    ],
    [
      "回す回数が違う量",
      { pieceCount: 4, rotationCount: 5, ...reading },
      false,
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const result = isPackingPuzzleWorkloadOfIdentity(value, identity);

    expect(result).toBe(expected);
  });
});
