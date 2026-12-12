import {
  assertSolitaireProblem,
  createSolitaireProblemIdentity,
  dealSolitaireProblem,
  isCurrentSolitaireProblemIdentity,
  isSolitaireRecordedProblemIdentity,
  restoreSolitaireProblem,
  SOLITAIRE_GENERATOR_VERSION,
  type SolitaireProblem,
} from "@/games/solitaire/problem/problem";

// 候補番号 0 の配り方。問題集の項目はこの配り方を前提にするので、配り方が変わったら生成器の版を上げる。
const problem: SolitaireProblem = {
  columns: [
    [46],
    [8, 6],
    [37, 18, 48],
    [50, 4, 22, 12],
    [31, 21, 38, 16, 26],
    [7, 19, 1, 24, 17, 2],
    [49, 47, 41, 14, 51, 28, 20],
  ],
  stock: [
    32, 13, 3, 23, 42, 11, 35, 30, 45, 39, 40, 36, 33, 15, 9, 10, 5, 29, 27, 34,
    43, 0, 44, 25,
  ],
};

describe("dealSolitaireProblem", () => {
  test("候補番号の文字列を種に52枚を並べ、左の列から1〜7枚、残りを山札に配ること", () => {
    const dealt = dealSolitaireProblem("0");

    expect(dealt).toEqual(problem);
  });

  test("別の候補番号では別の配り方になること", () => {
    const dealt = dealSolitaireProblem("1");

    expect(dealt).not.toEqual(problem);
  });
});

describe("createSolitaireProblemIdentity", () => {
  test("候補番号をそのまま seed にすること", () => {
    const identity = createSolitaireProblemIdentity("42");

    expect(identity).toEqual({
      generatorVersion: SOLITAIRE_GENERATOR_VERSION,
      seed: "42",
      conditions: {},
    });
  });

  const invalidSeeds = [
    ["数でない", "abc"],
    ["先頭に 0 が付く", "042"],
    ["負の数", "-1"],
    ["空", ""],
  ] as const;

  test.each(invalidSeeds)("%s seed を拒否すること", (_, seed) => {
    const act = () => createSolitaireProblemIdentity(seed);

    expect(act).toThrow(RangeError);
  });
});

describe("restoreSolitaireProblem", () => {
  const identity = createSolitaireProblemIdentity("0");

  test("identity の候補番号から同じ配り方を配り直すこと", () => {
    const restored = restoreSolitaireProblem(identity);

    expect(restored).toEqual({ problem, identity });
  });

  const invalidIdentities = [
    ["候補番号でない seed", { ...identity, seed: "abc" }, RangeError],
    ["別の版", { ...identity, generatorVersion: "1" }, Error],
  ] as const;

  test.each(invalidIdentities)(
    "%sの identity を拒否すること",
    (_, invalidIdentity, error) => {
      const act = () =>
        restoreSolitaireProblem(
          invalidIdentity as Parameters<typeof restoreSolitaireProblem>[0],
        );

      expect(act).toThrow(error);
    },
  );
});

describe("assertSolitaireProblem", () => {
  const cases: readonly (readonly [string, SolitaireProblem])[] = [
    [
      "列の枚数が左から1〜7枚でない",
      {
        columns: [
          problem.columns[1]!,
          problem.columns[0]!,
          ...problem.columns.slice(2),
        ],
        stock: problem.stock,
      },
    ],
    [
      "山札が24枚でない",
      { columns: problem.columns, stock: problem.stock.slice(1) },
    ],
    [
      "同じ札を2回配る",
      { columns: problem.columns, stock: [46, ...problem.stock.slice(1)] },
    ],
    [
      "札でない番号を配る",
      { columns: problem.columns, stock: [52, ...problem.stock.slice(1)] },
    ],
  ];

  test.each(cases)("%s問題を拒否すること", (_, invalidProblem) => {
    const act = () => assertSolitaireProblem(invalidProblem);

    expect(act).toThrow(RangeError);
  });

  test("候補番号から配った問題は受け付けること", () => {
    const act = () => assertSolitaireProblem(dealSolitaireProblem("12345"));

    expect(act).not.toThrow();
  });
});

describe("isCurrentSolitaireProblemIdentity", () => {
  const identity = createSolitaireProblemIdentity("0");
  const cases = [
    ["今の版の identity", identity, true],
    ["別の版", { ...identity, generatorVersion: "1" }, false],
    ["候補番号でない seed", { ...identity, seed: "abc" }, false],
    ["生成条件を持つ", { ...identity, conditions: { level: 1 } }, false],
    ["オブジェクトでない", "0", false],
  ] as const;

  test.each(cases)("%sなら %s を返すこと", (_, value, expected) => {
    const result = isCurrentSolitaireProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isSolitaireRecordedProblemIdentity", () => {
  const identity = createSolitaireProblemIdentity("0");
  const cases = [
    ["今の版の identity", identity, true],
    [
      "別の版で seed が文字列",
      {
        generatorVersion: "1",
        seed: "NcDTdazWkKgGLRhwYfBSFCVsvrpbqUHJZxnMOjQtAuEyoemXIilP",
        conditions: {},
      },
      true,
    ],
    ["今の版で候補番号でない seed", { ...identity, seed: "abc" }, false],
    ["生成条件が無い", { generatorVersion: "1", seed: "1" }, false],
  ] as const;

  test.each(cases)("%sなら %s を返すこと", (_, value, expected) => {
    const result = isSolitaireRecordedProblemIdentity(value);

    expect(result).toBe(expected);
  });
});
