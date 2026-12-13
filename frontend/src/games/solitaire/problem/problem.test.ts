import {
  assertSolitaireProblem,
  createSolitaireProblemIdentity,
  isCurrentSolitaireProblemIdentity,
  isSolitaireRecordedProblemIdentity,
  SOLITAIRE_GENERATOR_VERSION,
  type SolitaireProblem,
} from "@/games/solitaire/problem/problem";

const validProblem: SolitaireProblem = {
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

describe("assertSolitaireProblem", () => {
  const cases: readonly (readonly [string, SolitaireProblem])[] = [
    [
      "列の枚数が左から1〜7枚でない",
      {
        columns: [
          validProblem.columns[1]!,
          validProblem.columns[0]!,
          ...validProblem.columns.slice(2),
        ],
        stock: validProblem.stock,
      },
    ],
    [
      "山札が24枚でない",
      { columns: validProblem.columns, stock: validProblem.stock.slice(1) },
    ],
    [
      "同じ札を2回配る",
      {
        columns: validProblem.columns,
        stock: [46, ...validProblem.stock.slice(1)],
      },
    ],
    [
      "札でない番号を配る",
      {
        columns: validProblem.columns,
        stock: [52, ...validProblem.stock.slice(1)],
      },
    ],
  ];

  test.each(cases)("%s問題を拒否すること", (_, invalidProblem) => {
    const act = () => assertSolitaireProblem(invalidProblem);

    expect(act).toThrow(RangeError);
  });

  test("列に1〜7枚と山札24枚で52枚を1回ずつ配った問題は受け付けること", () => {
    const act = () => assertSolitaireProblem(validProblem);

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
