import {
  assertLoopPuzzleProblem,
  isCurrentLoopPuzzleProblemIdentity,
  isLoopPuzzleRecordedProblemIdentity,
  isLoopPuzzleSolveWorkload,
  LOOP_PUZZLE_GENERATOR_VERSION,
} from "@/games/loop-puzzle/problem/problem";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";

function createBlankBoard(columns: number, rows: number) {
  return parseLoopPuzzleBoard([
    "1".padEnd(columns, "."),
    ...Array(rows - 1).fill(".".repeat(columns)),
  ]);
}

describe("assertLoopPuzzleProblem", () => {
  const largestBoard = createBlankBoard(8, 10);

  test("合意した最大の広さの盤面を受け付けること", () => {
    const act = () => assertLoopPuzzleProblem({ board: largestBoard });

    expect(act).not.toThrow();
  });

  test.each([
    ["横が8マスを超える", createBlankBoard(9, 10)],
    ["縦が10マスを超える", createBlankBoard(8, 11)],
    ["1列だけの", parseLoopPuzzleBoard(["1", "1"])],
    ["線の要る数字が無い", parseLoopPuzzleBoard(["0.", ".."])],
  ])("%s盤面を拒否すること", (_, board) => {
    const act = () => assertLoopPuzzleProblem({ board });

    expect(act).toThrow(RangeError);
  });
});

describe("isCurrentLoopPuzzleProblemIdentity", () => {
  const identity = {
    generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
    seed: "1000000",
    conditions: {
      columns: 5,
      rows: 6,
      enclosedRatio: 0.45,
      clueRemovalCheck: "clue-and-dot",
      clueRatio: 0.45,
    },
  };
  function withCondition(condition: Record<string, unknown>) {
    return {
      ...identity,
      conditions: { ...identity.conditions, ...condition },
    };
  }

  test.each([
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["seed の無い identity", { ...identity, seed: "" }, false],
    ["横が広すぎる identity", withCondition({ columns: 9 }), false],
    ["縦の数の無い identity", withCondition({ rows: undefined }), false],
    [
      "決めていない囲む割合の identity",
      withCondition({ enclosedRatio: 0.5 }),
      false,
    ],
    [
      "決めていない外し方の identity",
      withCondition({ clueRemovalCheck: "none" }),
      false,
    ],
    [
      "決めていない数字の割合の identity",
      withCondition({ clueRatio: 0.9 }),
      false,
    ],
  ])("%s を判定すること", (_, value, expected) => {
    const result = isCurrentLoopPuzzleProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isLoopPuzzleRecordedProblemIdentity", () => {
  const olderIdentity = {
    generatorVersion: "0",
    seed: "loop-puzzle-older",
    conditions: { width: 7 },
  };

  test("版の違う identity も、版と seed があれば記録の identity として読むこと", () => {
    const result = isLoopPuzzleRecordedProblemIdentity(olderIdentity);

    expect(result).toBe(true);
  });
});

describe("isLoopPuzzleSolveWorkload", () => {
  const workload = {
    lineCount: 30,
    basicStallCount: 1,
    lookaheadStallCount: 0,
  };

  test.each([
    ["線の数と読みの量のある作業量", workload, true],
    ["輪にならない線の数の作業量", { ...workload, lineCount: 3 }, false],
    [
      "盤面に入りきらない線の数の作業量",
      { ...workload, lineCount: 179 },
      false,
    ],
    ["負の読みの量の作業量", { ...workload, basicStallCount: -1 }, false],
    ["先を読む量の無い作業量", { lineCount: 30, basicStallCount: 1 }, false],
  ])("%s を判定すること", (_, value, expected) => {
    const result = isLoopPuzzleSolveWorkload(value);

    expect(result).toBe(expected);
  });
});
