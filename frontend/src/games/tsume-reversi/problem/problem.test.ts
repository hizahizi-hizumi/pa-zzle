import {
  assertTsumeReversiProblem,
  isCurrentTsumeReversiProblemIdentity,
  isTsumeReversiRecordedProblemIdentity,
  TSUME_REVERSI_GENERATOR_VERSION,
} from "@/games/tsume-reversi/problem/problem";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

const notation = "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B";

describe("assertTsumeReversiProblem", () => {
  test("白があって黒が打てる盤を受け入れること", () => {
    const act = () =>
      assertTsumeReversiProblem({
        initialBoard: parseTsumeReversiBoard(notation),
      });

    expect(act).not.toThrow();
  });

  const invalidBoards = [
    ["白が無い", "BBB.../....../....../....../....../......"],
    ["黒が打てない", "W..B../....../....../....../....../......"],
  ] as const;

  test.each(invalidBoards)("%s盤を拒否すること", (_, invalid) => {
    const act = () =>
      assertTsumeReversiProblem({
        initialBoard: parseTsumeReversiBoard(invalid),
      });

    expect(act).toThrow(RangeError);
  });
});

describe("TsumeReversiProblemIdentity", () => {
  const identity = {
    generatorVersion: TSUME_REVERSI_GENERATOR_VERSION,
    seed: notation,
    conditions: { emptyCount: 5 },
  };

  test("今の版の identity を認めること", () => {
    const current = isCurrentTsumeReversiProblemIdentity(identity);

    expect(current).toBe(true);
  });

  const invalidIdentities = [
    ["版が違う", { ...identity, generatorVersion: "0" }],
    ["seed が盤として読めない", { ...identity, seed: "BBBBBB" }],
    ["空きの数が無い", { ...identity, conditions: {} }],
  ] as const;

  test.each(invalidIdentities)(
    "%s identity を、今の版と認めないこと",
    (_, value) => {
      const current = isCurrentTsumeReversiProblemIdentity(value);

      expect(current).toBe(false);
    },
  );

  test("前の版の identity を、記録の identity として認めること", () => {
    const recorded = isTsumeReversiRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "older",
      conditions: {},
    });

    expect(recorded).toBe(true);
  });
});
