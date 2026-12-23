import {
  assertPearlLoopProblem,
  isCurrentPearlLoopProblemIdentity,
  isPearlLoopRecordedProblemIdentity,
  isPearlLoopSolveWorkload,
  PEARL_LOOP_GENERATOR_VERSION,
} from "@/games/pearl-loop/problem/problem";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";

function createSinglePearlRows(columns: number, rows: number): string[] {
  return [
    "W".padEnd(columns, "."),
    ...Array<string>(rows - 1).fill(".".repeat(columns)),
  ];
}

describe("assertPearlLoopProblem", () => {
  test("いちばん広い8列10行の盤面を受け付けること", () => {
    const board = parsePearlLoopBoard(createSinglePearlRows(8, 10));
    const act = () => assertPearlLoopProblem({ board });

    expect(act).not.toThrow();
  });

  test.each([
    ["横が8マスを超える", createSinglePearlRows(9, 10)],
    ["縦が10マスを超える", createSinglePearlRows(8, 11)],
    ["1列だけの", createSinglePearlRows(1, 4)],
    ["真珠の無い", ["...", "..."]],
  ])("%s盤面を拒否すること", (_, rows) => {
    const board = parsePearlLoopBoard(rows);
    const act = () => assertPearlLoopProblem({ board });

    expect(act).toThrow(RangeError);
  });

  test("真珠の並びが盤面の広さに足りない盤面を拒否すること", () => {
    const board = { columns: 3, rows: 2, pearls: ["white"] as const };
    const act = () => assertPearlLoopProblem({ board });

    expect(act).toThrow(RangeError);
  });
});

describe("isCurrentPearlLoopProblemIdentity", () => {
  const identity = {
    generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
    seed: "10000088",
    conditions: { columns: 6, rows: 6 },
  };

  test.each([
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["seed の無い identity", { ...identity, seed: "" }, false],
    [
      "横が広すぎる identity",
      { ...identity, conditions: { columns: 9, rows: 9 } },
      false,
    ],
    [
      "縦の数の無い identity",
      { ...identity, conditions: { columns: 6 } },
      false,
    ],
  ])("%s を判定すること", (_, value, expected) => {
    const result = isCurrentPearlLoopProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isPearlLoopRecordedProblemIdentity", () => {
  const olderIdentity = {
    generatorVersion: "0",
    seed: "pearl-loop-older",
    conditions: { width: 7 },
  };

  test("版の違う identity も、版と seed があれば記録の identity として読むこと", () => {
    const result = isPearlLoopRecordedProblemIdentity(olderIdentity);

    expect(result).toBe(true);
  });
});

describe("isPearlLoopSolveWorkload", () => {
  const workload = { threadCount: 28, pearlCount: 10 };

  test.each([
    ["輪の長さと真珠の数のある作業量", workload, true],
    ["輪にならない糸の数の作業量", { ...workload, threadCount: 3 }, false],
    [
      "盤面に入りきらない糸の数の作業量",
      { ...workload, threadCount: 81 },
      false,
    ],
    ["真珠の無い作業量", { ...workload, pearlCount: 0 }, false],
    ["真珠の数の無い作業量", { threadCount: 28 }, false],
  ])("%s を判定すること", (_, value, expected) => {
    const result = isPearlLoopSolveWorkload(value);

    expect(result).toBe(expected);
  });
});
