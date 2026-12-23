import {
  assertNumberSnakeProblem,
  isCurrentNumberSnakeProblemIdentity,
  isNumberSnakeRecordedProblemIdentity,
  isNumberSnakeSolveWorkload,
  NUMBER_SNAKE_GENERATOR_VERSION,
} from "@/games/number-snake/problem/problem";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";

describe("assertNumberSnakeProblem", () => {
  const validBoard = parseNumberSnakeBoard(["1 .", ". 4"]);
  const filledBoard = parseNumberSnakeBoard(["1 2", "3 4"]);
  const oversizedBoard = {
    size: 9,
    givens: Array.from({ length: 81 }, (_, index) =>
      index === 0 || index === 80 ? index + 1 : null,
    ),
  };

  test("置く数字の残った盤面を受け付けること", () => {
    const act = () => assertNumberSnakeProblem({ board: validBoard });

    expect(act).not.toThrow();
  });

  const invalidCases = [
    ["置く数字の無い", filledBoard],
    ["一辺が8マスを超える", oversizedBoard],
  ] as const;

  test.each(invalidCases)("%s盤面を拒否すること", (_, board) => {
    const act = () => assertNumberSnakeProblem({ board });

    expect(act).toThrow(RangeError);
  });
});

const identity = {
  generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
  seed: "2",
  conditions: { size: 5, keepRatio: 0.6, hiddenRunLimit: 2 },
};

describe("isCurrentNumberSnakeProblemIdentity", () => {
  const cases = [
    ["今の版の identity", identity, true],
    [
      "隠す並びに上限の無い identity",
      {
        ...identity,
        conditions: { ...identity.conditions, hiddenRunLimit: null },
      },
      true,
    ],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["seed の無い identity", { ...identity, seed: "" }, false],
    [
      "問題集に無い盤面の大きさの identity",
      { ...identity, conditions: { ...identity.conditions, size: 9 } },
      false,
    ],
    [
      "決めていない残す割合の identity",
      { ...identity, conditions: { ...identity.conditions, keepRatio: 0.9 } },
      false,
    ],
    [
      "隠す並びの上限の無い条件の identity",
      { ...identity, conditions: { size: 5, keepRatio: 0.6 } },
      false,
    ],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isCurrentNumberSnakeProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isNumberSnakeRecordedProblemIdentity", () => {
  const olderIdentity = {
    generatorVersion: "0",
    seed: "older",
    conditions: { width: 7 },
  };

  test("版の違う identity も、版と seed があれば記録の identity として読むこと", () => {
    const result = isNumberSnakeRecordedProblemIdentity(olderIdentity);

    expect(result).toBe(true);
  });
});

describe("isNumberSnakeSolveWorkload", () => {
  const workload = {
    hiddenNumberCount: 10,
    cellReadingCount: 0,
    immediateContradictionCount: 0,
    lookaheadCount: 0,
    heldNumberCount: 0,
  };
  const cases = [
    ["置く数字のある作業の量", workload, true],
    ["置く数字の無い作業の量", { ...workload, hiddenNumberCount: 0 }, false],
    [
      "盤面に入りきらない作業の量",
      { ...workload, hiddenNumberCount: 63 },
      false,
    ],
    ["数でない作業の量", { ...workload, lookaheadCount: "1" }, false],
    ["読みの量の無い作業の量", { hiddenNumberCount: 10 }, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const result = isNumberSnakeSolveWorkload(value);

    expect(result).toBe(expected);
  });
});
