import {
  assertLightUpProblem,
  isCurrentLightUpProblemIdentity,
  isLightUpRecordedProblemIdentity,
  isLightUpSolveWorkload,
  LIGHT_UP_GENERATOR_VERSION,
} from "@/games/light-up/problem/problem";
import { parseLightUpBoard } from "@/games/light-up/puzzle/board";

describe("assertLightUpProblem", () => {
  const validProblem = { board: parseLightUpBoard([".1.", ".#.", "..2"]) };
  const unsatisfiableProblem = {
    board: parseLightUpBoard(["3..", "...", "..."]),
  };
  const allBlackProblem = { board: parseLightUpBoard(["#0", "1#"]) };
  const oversizedProblem = {
    board: parseLightUpBoard(Array(11).fill("...........")),
  };

  test("どの数字も接する白いマスの数以下の盤面を受け付けること", () => {
    const act = () => assertLightUpProblem(validProblem);

    expect(act).not.toThrow();
  });

  test("接する白いマスより大きい数字を拒否すること", () => {
    const act = () => assertLightUpProblem(unsatisfiableProblem);

    expect(act).toThrow(RangeError);
  });

  test("白いマスの無い盤面を拒否すること", () => {
    const act = () => assertLightUpProblem(allBlackProblem);

    expect(act).toThrow(RangeError);
  });

  test("一辺が10マスを超える盤面を拒否すること", () => {
    const act = () => assertLightUpProblem(oversizedProblem);

    expect(act).toThrow(RangeError);
  });
});

describe("isCurrentLightUpProblemIdentity", () => {
  const identity = {
    generatorVersion: LIGHT_UP_GENERATOR_VERSION,
    seed: "1000023",
    conditions: {
      size: 6,
      blackDensity: 0.2,
      pointSymmetric: true,
      clueRemovalCheck: "uniqueness",
      clueKeepRatio: 0.6,
    },
  };

  const cases = [
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["seed の無い identity", { ...identity, seed: "" }, false],
    [
      "問題集に無い盤面の大きさの identity",
      { ...identity, conditions: { ...identity.conditions, size: 11 } },
      false,
    ],
    [
      "決めていない黒いマスの密度の identity",
      {
        ...identity,
        conditions: { ...identity.conditions, blackDensity: 0.5 },
      },
      false,
    ],
    [
      "数字の外し方の無い identity",
      {
        ...identity,
        conditions: { ...identity.conditions, clueRemovalCheck: undefined },
      },
      false,
    ],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isCurrentLightUpProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isLightUpRecordedProblemIdentity", () => {
  const olderIdentity = {
    generatorVersion: "0",
    seed: "light-up-older",
    conditions: { width: 7 },
  };

  test("版の違う identity も、版と seed があれば記録の identity として読むこと", () => {
    const result = isLightUpRecordedProblemIdentity(olderIdentity);

    expect(result).toBe(true);
  });
});

describe("isLightUpSolveWorkload", () => {
  const workload = {
    whiteCellCount: 28,
    basicRoundCount: 5,
    singleLookaheadStallCount: 1,
    chainStallCount: 0,
  };
  const cases = [
    ["白いマスと読みの量のある作業量", workload, true],
    ["白いマスの無い作業量", { ...workload, whiteCellCount: 0 }, false],
    ["盤面に入りきらない作業量", { ...workload, whiteCellCount: 101 }, false],
    ["数でない作業量", { ...workload, whiteCellCount: "28" }, false],
    [
      "基本の読みを当てていない作業量",
      { ...workload, basicRoundCount: 0 },
      false,
    ],
    ["読みの量の無い作業量", { whiteCellCount: 28 }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isLightUpSolveWorkload(value);

    expect(result).toBe(expected);
  });
});
