import {
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  isPackingPuzzleWorkload,
  measurePackingPuzzleWorkload,
} from "@/games/packing-puzzle/problem/workload";

describe("measurePackingPuzzleWorkload", () => {
  // 向きの種類は A と C が4、B が2、D が1。答えの向きまでは A が3回、B が1回、C が2回。
  const identity: PackingPuzzleProblemIdentity = {
    generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
    seed: "AABB#/AAABB/C##DD/CCCDD",
    conditions: { initialRotations: [1, 1, 2, 0] },
  };

  test("ピースの数と、答えの向きまで一方向に回す最低限の回数の合計を数えること", () => {
    const workload = measurePackingPuzzleWorkload(identity);

    expect(workload).toEqual({ pieceCount: 4, rotationCount: 6 });
  });
});

describe("isPackingPuzzleWorkload", () => {
  const cases = [
    [
      "ピースと回す回数のある作業の量",
      { pieceCount: 4, rotationCount: 6 },
      true,
    ],
    ["ピースの無い作業の量", { pieceCount: 0, rotationCount: 6 }, false],
    ["回さずに解ける作業の量", { pieceCount: 4, rotationCount: 0 }, false],
    ["回す回数の無い作業の量", { pieceCount: 4 }, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const result = isPackingPuzzleWorkload(value);

    expect(result).toBe(expected);
  });
});
