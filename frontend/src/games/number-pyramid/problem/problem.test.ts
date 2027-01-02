import {
  assertNumberPyramidProblem,
  isCurrentNumberPyramidProblemIdentity,
  isNumberPyramidRecordedProblemIdentity,
  NUMBER_PYRAMID_GENERATOR_VERSION,
} from "@/games/number-pyramid/problem/problem";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

describe("assertNumberPyramidProblem", () => {
  test("決まりに反しない、空きのある盤を受け入れること", () => {
    const act = () =>
      assertNumberPyramidProblem({
        clues: parseNumberPyramidBoard([".", "12 .", ". . 5", "5 3 . ."]),
      });

    expect(act).not.toThrow();
  });

  const invalidRows = [
    ["遊べない大きさ", [".", ". .", "5 3 ."]],
    ["空きが無い", ["21", "12 9", "8 4 5", "5 3 1 4"]],
    ["段に入りえない数のある", [".", ". .", "18 . .", ". . . ."]],
    ["足し算が合わない", [".", ". .", "9 . .", "5 3 . ."]],
    ["いちばん下の段で数が重なる", [".", ". .", ". . .", "5 . . 5"]],
  ] as const;

  test.each(invalidRows)("%s盤を拒否すること", (_, rows) => {
    const act = () =>
      assertNumberPyramidProblem({ clues: parseNumberPyramidBoard(rows) });

    expect(act).toThrow(RangeError);
  });
});

describe("NumberPyramidProblemIdentity", () => {
  const identity = {
    generatorVersion: NUMBER_PYRAMID_GENERATOR_VERSION,
    seed: "6513:0,7,9",
    conditions: { baseSize: 4, clueCount: 3 },
  };

  test("今の版の identity を認めること", () => {
    const current = isCurrentNumberPyramidProblemIdentity(identity);

    expect(current).toBe(true);
  });

  const invalidIdentities = [
    ["版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が空", { ...identity, seed: "" }],
    [
      "遊べない大きさ",
      { ...identity, conditions: { ...identity.conditions, baseSize: 7 } },
    ],
    [
      "最初の数が0個",
      { ...identity, conditions: { ...identity.conditions, clueCount: 0 } },
    ],
  ] as const;

  test.each(invalidIdentities)(
    "%s identity を、今の版と認めないこと",
    (_, value) => {
      const current = isCurrentNumberPyramidProblemIdentity(value);

      expect(current).toBe(false);
    },
  );

  test("前の版の identity を、記録の identity として認めること", () => {
    const recorded = isNumberPyramidRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "older",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});
