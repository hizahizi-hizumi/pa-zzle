import {
  assertPipePuzzleProblem,
  isCurrentPipePuzzleProblemIdentity,
  isPipePuzzleRecordedProblemIdentity,
  isPipePuzzleSolveWorkload,
  PIPE_PUZZLE_GENERATOR_VERSION,
} from "@/games/pipe-puzzle/problem/problem";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";

describe("assertPipePuzzleProblem", () => {
  const { board, turns } = parsePipePuzzleGrid(["┌┬╷", "╵└╴"]);
  const solvedTurns = parsePipePuzzleGrid(["┌┬╴", "╵└╴"]).turns;

  test("水の届かないパイプがある盤を受け入れること", () => {
    const act = () => assertPipePuzzleProblem({ board, initialTurns: turns });

    expect(act).not.toThrow();
  });

  const invalidTurns = [
    ["全部に水が届いている", solvedTurns],
    ["盤のマスの数と合わない", [0]],
  ] as const;

  test.each(invalidTurns)("%s最初の向きを拒否すること", (_, initialTurns) => {
    const act = () => assertPipePuzzleProblem({ board, initialTurns });

    expect(act).toThrow(RangeError);
  });
});

describe("isPipePuzzleSolveWorkload", () => {
  const cases = [
    [
      "仮に向ける所の無い量",
      { requiredTurnCount: 30, trialPipeCount: 0 },
      true,
    ],
    ["1回も回さない量", { requiredTurnCount: 0, trialPipeCount: 0 }, false],
    ["項目の欠けた量", { requiredTurnCount: 30 }, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const valid = isPipePuzzleSolveWorkload(value);

    expect(valid).toBe(expected);
  });
});

describe("PipePuzzleProblemIdentity", () => {
  const conditions = { difficulty: "4", columns: 8, rows: 10 };
  const identity = {
    generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
    seed: "2",
    conditions,
  };

  test("今の版の identity を認めること", () => {
    const current = isCurrentPipePuzzleProblemIdentity(identity);

    expect(current).toBe(true);
  });

  const invalidIdentities = [
    ["版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が空", { ...identity, seed: "" }],
    [
      "未定義のレベル",
      { ...identity, conditions: { ...conditions, difficulty: "6" } },
    ],
    [
      "広すぎる列数",
      { ...identity, conditions: { ...conditions, columns: 9 } },
    ],
    ["狭すぎる行数", { ...identity, conditions: { ...conditions, rows: 4 } }],
  ] as const;

  test.each(invalidIdentities)(
    "%s identity を、今の版と認めないこと",
    (_, value) => {
      const current = isCurrentPipePuzzleProblemIdentity(value);

      expect(current).toBe(false);
    },
  );

  test("前の版の identity を、記録の identity として認めること", () => {
    const recorded = isPipePuzzleRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "older",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});
