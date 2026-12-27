import {
  assertMake24Problem,
  createMake24ProblemIdentity,
  isCurrentMake24ProblemIdentity,
  isMake24RecordedProblemIdentity,
} from "@/games/make-24/problem/problem";

describe("assertMake24Problem", () => {
  test("1から13までの4つの数を小さい順に並べた問題を受け付けること", () => {
    const act = () => assertMake24Problem({ numbers: [1, 7, 7, 13] });

    expect(act).not.toThrow();
  });

  const invalidCases = [
    ["数が3つ", [1, 2, 3]],
    ["数が5つ", [1, 2, 3, 4, 5]],
    ["0を含む", [0, 3, 8, 8]],
    ["14を含む", [1, 3, 8, 14]],
    ["整数でない数を含む", [1, 2.5, 8, 8]],
    ["小さい順でない", [3, 1, 8, 8]],
  ] as const;

  test.each(invalidCases)("%s 問題を拒否すること", (_, numbers) => {
    const act = () => assertMake24Problem({ numbers });

    expect(act).toThrow(RangeError);
  });
});

describe("createMake24ProblemIdentity", () => {
  test("4つの数だけから identity を作ること", () => {
    const identity = createMake24ProblemIdentity({ numbers: [1, 3, 4, 6] });

    expect(identity).toEqual({
      generatorVersion: "1",
      seed: "1.3.4.6",
      conditions: {},
    });
  });
});

describe("isCurrentMake24ProblemIdentity", () => {
  const identity = createMake24ProblemIdentity({ numbers: [1, 3, 4, 6] });
  const cases = [
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    [
      "数の並びが小さい順でない identity",
      { ...identity, seed: "3.1.4.6" },
      false,
    ],
    ["数を余分な0で書いた identity", { ...identity, seed: "01.3.4.6" }, false],
    ["数が足りない identity", { ...identity, seed: "1.3.4" }, false],
    [
      "条件を持つ identity",
      { ...identity, conditions: { maximum: 13 } },
      false,
    ],
    ["オブジェクトでない値", "1.3.4.6", false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const current = isCurrentMake24ProblemIdentity(value);

    expect(current).toBe(expected);
  });
});

describe("isMake24RecordedProblemIdentity", () => {
  const cases = [
    [
      "前の生成器の版の identity",
      { generatorVersion: "0", seed: "old", conditions: { maximum: 9 } },
      true,
    ],
    [
      "今の版だが数の組を読めない identity",
      { generatorVersion: "1", seed: "old", conditions: {} },
      false,
    ],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const recorded = isMake24RecordedProblemIdentity(value);

    expect(recorded).toBe(expected);
  });
});
