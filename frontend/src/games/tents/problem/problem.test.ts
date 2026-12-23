import {
  assertTentsProblem,
  isCurrentTentsProblemIdentity,
  isTentsRecordedProblemIdentity,
  isTentsSolveWorkload,
  TENTS_GENERATOR_VERSION,
} from "@/games/tents/problem/problem";
import {
  parseTentsSolvedLayout,
  type TentsBoard,
} from "@/games/tents/puzzle/board";

const { board } = parseTentsSolvedLayout(["TA.", "...", "AT."]);

describe("assertTentsProblem", () => {
  const { board: oversizedBoard } = parseTentsSolvedLayout([
    "TA.........",
    ...Array<string>(10).fill("..........."),
  ]);
  const { board: treelessBoard } = parseTentsSolvedLayout(["..", ".."]);
  const { board: enclosedTreeBoard } = parseTentsSolvedLayout([
    "TT.A",
    "TA..",
    "...A",
    "....",
  ]);
  const invalidCases: [string, TentsBoard][] = [
    ["一辺が10マスを超える", oversizedBoard],
    ["木の無い", treelessBoard],
    ["行の数字の合計が木の数と違う", { ...board, rowTentCounts: [1, 1, 1] }],
    ["列の数字の合計が木の数と違う", { ...board, columnTentCounts: [1, 0, 0] }],
    ["まわりが木だけの木がある", enclosedTreeBoard],
  ];

  test("木の数と外の数字の合計が合う盤面を受け付けること", () => {
    const act = () => assertTentsProblem({ board });

    expect(act).not.toThrow();
  });

  test.each(invalidCases)("%s 盤面を拒否すること", (_, invalid) => {
    const act = () => assertTentsProblem({ board: invalid });

    expect(act).toThrow(RangeError);
  });
});

describe("isCurrentTentsProblemIdentity", () => {
  const identity = {
    generatorVersion: TENTS_GENERATOR_VERSION,
    seed: "10000019",
    conditions: { size: 7, treeCount: 9, treePlacement: "random" },
  };
  const { conditions } = identity;

  const cases = [
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["seed の無い identity", { ...identity, seed: "" }, false],
    [
      "一辺が10マスを超える identity",
      { ...identity, conditions: { ...conditions, size: 11 } },
      false,
    ],
    [
      "一辺が6マスより短い identity",
      { ...identity, conditions: { ...conditions, size: 5, treeCount: 4 } },
      false,
    ],
    [
      "生成で調べない木の本数の identity",
      { ...identity, conditions: { ...conditions, treeCount: 12 } },
      false,
    ],
    [
      "知らない木の付け方の identity",
      { ...identity, conditions: { ...conditions, treePlacement: "corner" } },
      false,
    ],
    ["盤面の大きさの無い identity", { ...identity, conditions: {} }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isCurrentTentsProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isTentsRecordedProblemIdentity", () => {
  const olderIdentity = {
    generatorVersion: "0",
    seed: "tents-older",
    conditions: { width: 7 },
  };

  test("版の違う identity も、版と seed があれば記録の identity として読むこと", () => {
    const result = isTentsRecordedProblemIdentity(olderIdentity);

    expect(result).toBe(true);
  });
});

describe("isTentsSolveWorkload", () => {
  const workload = {
    treeCount: 9,
    basicRoundCount: 5,
    stallCount: 2,
    pairingStallCount: 1,
    combiningStallCount: 0,
  };
  const cases = [
    ["木のある作業量", workload, true],
    ["木の無い作業量", { ...workload, treeCount: 0 }, false],
    ["盤面に入りきらない作業量", { ...workload, treeCount: 101 }, false],
    ["数でない作業量", { ...workload, treeCount: "9" }, false],
    ["読みの量の無い作業量", { treeCount: 9 }, false],
    [
      "手詰まりより多く組を読んだ作業量",
      { ...workload, pairingStallCount: 3 },
      false,
    ],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isTentsSolveWorkload(value);

    expect(result).toBe(expected);
  });
});
