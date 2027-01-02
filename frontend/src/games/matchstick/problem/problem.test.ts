import {
  assertMatchstickProblem,
  isCurrentMatchstickProblemIdentity,
  isMatchstickRecordedProblemIdentity,
  MATCHSTICK_GENERATOR_VERSION,
} from "@/games/matchstick/problem/problem";
import { createMatchstickDigitCell } from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";

describe("assertMatchstickProblem", () => {
  test("間違った式を受け入れること", () => {
    const act = () =>
      assertMatchstickProblem({
        startBoard: createMatchstickBoard("9-2=8"),
        moveLimit: 1,
      });

    expect(act).not.toThrow();
  });

  const invalidBoards = [
    ["始めから正しい式", createMatchstickBoard("9-2=7")],
    ["読めない字のある式", [createMatchstickDigitCell([])]],
  ] as const;

  test.each(invalidBoards)("%sを拒否すること", (_, startBoard) => {
    const act = () => assertMatchstickProblem({ startBoard, moveLimit: 1 });

    expect(act).toThrow(RangeError);
  });
});

describe("MatchstickProblemIdentity", () => {
  const identity = {
    generatorVersion: MATCHSTICK_GENERATOR_VERSION,
    seed: "9-2=8",
    conditions: { moveLimit: 1 },
  };

  test("今の版の identity を認めること", () => {
    const current = isCurrentMatchstickProblemIdentity(identity);

    expect(current).toBe(true);
  });

  const invalidIdentities = [
    ["版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が空", { ...identity, seed: "" }],
    ["マッチ棒で書けない字のある", { ...identity, seed: "9×2=8" }],
    ["始めから正しい式の", { ...identity, seed: "9-2=7" }],
    ["動かす本数が範囲の外の", { ...identity, conditions: { moveLimit: 4 } }],
  ] as const;

  test.each(invalidIdentities)(
    "%s identity を、今の版と認めないこと",
    (_, value) => {
      const current = isCurrentMatchstickProblemIdentity(value);

      expect(current).toBe(false);
    },
  );

  test("前の版の identity を、記録の identity として認めること", () => {
    const recorded = isMatchstickRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "older",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});
