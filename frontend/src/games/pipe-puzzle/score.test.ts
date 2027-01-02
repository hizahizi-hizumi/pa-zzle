import {
  calculatePipePuzzlePlayScore,
  calculatePipePuzzleTimeDeltaMs,
  PIPE_PUZZLE_SCORE_MAXIMUMS,
} from "@/games/pipe-puzzle/score";

/** 基準時間は 15秒 + 50×1.2秒 + 5×4秒 = 95秒。 */
const workload = { requiredTurnCount: 50, trialPipeCount: 5 };

describe("PIPE_PUZZLE_SCORE_MAXIMUMS", () => {
  test("合計が100点になること", () => {
    const total = Object.values(PIPE_PUZZLE_SCORE_MAXIMUMS).reduce(
      (sum, maximum) => sum + maximum,
      0,
    );

    expect(total).toBe(100);
  });
});

describe("calculatePipePuzzlePlayScore", () => {
  const cases = [
    ["基準時間ちょうど", 95_000, 100],
    ["基準時間の2倍かかった", 190_000, 50],
    ["基準時間の3倍かかった", 285_000, 0],
  ] as const;

  test.each(cases)(
    "%sプレイの点を、かかった時間だけから求めること",
    (_, elapsedMs, speed) => {
      const score = calculatePipePuzzlePlayScore({ elapsedMs, workload });

      expect(score).toEqual({ total: speed, breakdown: { speed } });
    },
  );
});

describe("calculatePipePuzzleTimeDeltaMs", () => {
  test("必要な回数と、先を追うパイプの数から決まる基準時間との差を返すこと", () => {
    const delta = calculatePipePuzzleTimeDeltaMs({
      elapsedMs: 90_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
