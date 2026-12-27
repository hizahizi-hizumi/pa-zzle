import {
  assertNurikabeProblem,
  getNurikabeSolveWorkload,
  isCurrentNurikabeProblemIdentity,
  isNurikabeRecordedProblemIdentity,
  isNurikabeSolveWorkload,
  NURIKABE_GENERATOR_VERSION,
  type NurikabeProblem,
} from "@/games/nurikabe/problem/problem";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

describe("assertNurikabeProblem", () => {
  const cases: readonly [string, NurikabeProblem][] = [
    ["数字が1つも無い問題", parseNurikabeClueRows(["..", ".."])],
    ["数字の合計が盤のマス数を超える問題", parseNurikabeClueRows(["3.", ".2"])],
    ["壁のマスが残らない問題", parseNurikabeClueRows(["4.", ".."])],
    [
      "数字の数がマスの数と合わない問題",
      { width: 2, height: 2, clues: [1, null, null] },
    ],
  ];

  test.each(cases)("%s を拒否すること", (_, problem) => {
    const act = () => assertNurikabeProblem(problem);

    expect(act).toThrow(RangeError);
  });
});

describe("getNurikabeSolveWorkload", () => {
  const problem = parseNurikabeClueRows(["3...", "....", "..2."]);

  test("盤のマス数から数字の合計を引いた数を塗る壁のマスの数にし、読みの量を添えること", () => {
    const workload = getNurikabeSolveWorkload(problem, {
      roundCount: 4,
      hardRoundCount: 1,
    });

    expect(workload).toEqual({
      seaCellCount: 7,
      roundCount: 4,
      hardRoundCount: 1,
    });
  });
});

describe("isCurrentNurikabeProblemIdentity", () => {
  const identity = {
    generatorVersion: NURIKABE_GENERATOR_VERSION,
    seed: "..........5.2.........1.........1..1..2.3........",
    conditions: { width: 7, height: 7 },
  };
  const invalidCases = [
    ["生成器の版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が空", { ...identity, seed: "" }],
    ["条件が無い", { ...identity, conditions: undefined }],
    ["盤の幅が0", { ...identity, conditions: { width: 0, height: 7 } }],
  ] as const;

  test("今の生成器の identity を受け入れること", () => {
    const accepted = isCurrentNurikabeProblemIdentity(identity);

    expect(accepted).toBe(true);
  });

  test.each(invalidCases)("%s identity を拒否すること", (_, value) => {
    const accepted = isCurrentNurikabeProblemIdentity(value);

    expect(accepted).toBe(false);
  });
});

describe("isNurikabeRecordedProblemIdentity", () => {
  const otherVersionIdentity = {
    generatorVersion: "0",
    seed: "nk-old",
    conditions: { size: 5 },
  };

  test("生成器の版が今と違う identity も、記録の識別情報として受け入れること", () => {
    const accepted = isNurikabeRecordedProblemIdentity(otherVersionIdentity);

    expect(accepted).toBe(true);
  });
});

describe("isNurikabeSolveWorkload", () => {
  const cases = [
    [
      "壁のマスと段の数が正の整数で、上の段の数が段の数以下",
      { seaCellCount: 30, roundCount: 12, hardRoundCount: 0 },
      true,
    ],
    [
      "壁のマスの数が0",
      { seaCellCount: 0, roundCount: 12, hardRoundCount: 0 },
      false,
    ],
    ["段の数が無い", { seaCellCount: 30, hardRoundCount: 0 }, false],
    [
      "上の段の数が段の数より多い",
      { seaCellCount: 30, roundCount: 2, hardRoundCount: 3 },
      false,
    ],
    ["壁のマスの数が無い", {}, false],
  ] as const;

  test.each(cases)("%s 値を %s と判定すること", (_, value, expected) => {
    const accepted = isNurikabeSolveWorkload(value);

    expect(accepted).toBe(expected);
  });
});
