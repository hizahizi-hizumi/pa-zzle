import {
  assertLineConnectProblem,
  isCurrentLineConnectProblemIdentity,
  isLineConnectRecordedProblemIdentity,
  isLineConnectSolveWorkload,
  LINE_CONNECT_GENERATOR_VERSION,
} from "@/games/line-connect/problem/problem";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";

function createBoard(
  width: number,
  height: number,
  lineCount: number,
): LineConnectBoard {
  return {
    width,
    height,
    pairs: Array.from(
      { length: lineCount },
      (_, line) => [line * 2, line * 2 + 1] as const,
    ),
  };
}

describe("assertLineConnectProblem", () => {
  const acceptedCases = [
    ["いちばん小さい盤面", createBoard(5, 5, 4)],
    ["いちばん大きい盤面", createBoard(8, 10, 9)],
  ] as const;

  test.each(acceptedCases)("%sを受け入れること", (_, board) => {
    const act = () => assertLineConnectProblem({ board });

    expect(act).not.toThrow();
  });

  const rejectedCases = [
    ["横が狭い盤面", createBoard(4, 5, 4)],
    ["横が広い盤面", createBoard(9, 10, 9)],
    ["縦が長い盤面", createBoard(8, 11, 9)],
    ["線の少ない盤面", createBoard(5, 5, 3)],
    ["線の多い盤面", createBoard(8, 10, 10)],
  ] as const;

  test.each(rejectedCases)("%sを拒むこと", (_, board) => {
    const act = () => assertLineConnectProblem({ board });

    expect(act).toThrow(RangeError);
  });
});

const identity = {
  generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
  seed: "seed",
  conditions: {
    width: 5,
    height: 6,
    lineCount: 4,
    readingDepthLimit: 6,
    deepeningStepCount: 0,
  },
};

describe("isCurrentLineConnectProblemIdentity", () => {
  const cases = [
    ["今の版の identity", identity, true],
    ["前の版の identity", { ...identity, generatorVersion: "0" }, false],
    ["seed の空の identity", { ...identity, seed: "" }, false],
    [
      "範囲の外の盤面の identity",
      { ...identity, conditions: { ...identity.conditions, width: 9 } },
      false,
    ],
    [
      "生成の深さの無い identity",
      { ...identity, conditions: { width: 5, height: 6, lineCount: 4 } },
      false,
    ],
    ["identity でない値", null, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const current = isCurrentLineConnectProblemIdentity(value);

    expect(current).toBe(expected);
  });
});

describe("isLineConnectRecordedProblemIdentity", () => {
  test("前の版の identity も記録として読むこと", () => {
    const recorded = isLineConnectRecordedProblemIdentity({
      ...identity,
      generatorVersion: "0",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});

describe("isLineConnectSolveWorkload", () => {
  const workload = {
    cellCount: 30,
    lineCount: 4,
    readingCount: 2,
    lookaheadCount: 1,
  };
  const cases = [
    ["正しい作業の量", workload, true],
    ["マスの無い作業の量", { ...workload, cellCount: 0 }, false],
    [
      "先を読む所より多い、線をたどる所",
      { ...workload, lookaheadCount: 3 },
      false,
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const valid = isLineConnectSolveWorkload(value);

    expect(valid).toBe(expected);
  });
});
