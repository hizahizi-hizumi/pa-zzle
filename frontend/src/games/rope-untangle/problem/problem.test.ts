import {
  assertRopeUntangleProblem,
  isCurrentRopeUntangleProblemIdentity,
  isRopeUntangleRecordedProblemIdentity,
  ROPE_UNTANGLE_GENERATOR_VERSION,
} from "@/games/rope-untangle/problem/problem";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

describe("assertRopeUntangleProblem", () => {
  test("重なりと空いた穴のある盤を受け入れること", () => {
    const { board, ropes } = parseRopeUntangleArrangement("5:02-13:");

    const act = () => assertRopeUntangleProblem({ board, initialRopes: ropes });

    expect(act).not.toThrow();
  });

  const invalidProblems = [
    ["始めから重なりが無い", "5:01-23:"],
    ["空いた穴が無い", "4:02-13:"],
  ] as const;

  test.each(invalidProblems)("%s盤を拒否すること", (_, text) => {
    const { board, ropes } = parseRopeUntangleArrangement(text);

    const act = () => assertRopeUntangleProblem({ board, initialRopes: ropes });

    expect(act).toThrow(RangeError);
  });

  test("端が盤に無い穴にある盤を拒否すること", () => {
    const { board, ropes } = parseRopeUntangleArrangement("5:02-13:");

    const act = () =>
      assertRopeUntangleProblem({
        board: { ...board, holeCount: 3 },
        initialRopes: ropes,
      });

    expect(act).toThrow(RangeError);
  });
});

describe("RopeUntangleProblemIdentity", () => {
  const identity = {
    generatorVersion: ROPE_UNTANGLE_GENERATOR_VERSION,
    seed: "13:1c-24-03-6b-59-8a:ab",
    conditions: { holeCount: 13, ropeCount: 6, pinnedEndCount: 2 },
  };

  test("今の版の identity を認めること", () => {
    const current = isCurrentRopeUntangleProblemIdentity(identity);

    expect(current).toBe(true);
  });

  const invalidIdentities = [
    ["版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が空", { ...identity, seed: "" }],
    [
      "ロープが0本",
      { ...identity, conditions: { ...identity.conditions, ropeCount: 0 } },
    ],
    ["条件が無い", { ...identity, conditions: null }],
  ] as const;

  test.each(invalidIdentities)(
    "%s identity を、今の版と認めないこと",
    (_, value) => {
      const current = isCurrentRopeUntangleProblemIdentity(value);

      expect(current).toBe(false);
    },
  );

  test("前の版の identity を、記録の identity として認めること", () => {
    const recorded = isRopeUntangleRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "older",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});
