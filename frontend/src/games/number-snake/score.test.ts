import {
  calculateNumberSnakePlayScore,
  calculateNumberSnakeSpeedScoreRule,
  calculateNumberSnakeTimeDeltaMs,
} from "@/games/number-snake/score";

const workload = {
  hiddenNumberCount: 20,
  cellReadingCount: 2,
  immediateContradictionCount: 1,
  lookaheadCount: 2,
  heldNumberCount: 5,
};

describe("calculateNumberSnakeSpeedScoreRule", () => {
  test("置く数字の数と読みの量から、問題ごとの基準時間を決めること", () => {
    const rule = calculateNumberSnakeSpeedScoreRule(workload);

    // 10 + 20×3 + 2×5 + 1×10 + 2×30 = 150秒。
    expect(rule).toEqual({ fullScoreMs: 150_000, zeroScoreMs: 300_000 });
  });
});

describe("calculateNumberSnakeTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateNumberSnakeTimeDeltaMs({
      elapsedMs: 120_000,
      workload,
    });

    expect(delta).toBe(-30_000);
  });
});

describe("calculateNumberSnakePlayScore", () => {
  const cases = [
    ["基準時間ちょうどで何も外さない", 150_000, 0, 70, 30],
    ["基準時間の1.5倍で2回外した", 225_000, 2, 35, 20],
    ["基準時間の2倍を超えて7回外した", 310_000, 7, 0, 0],
  ] as const;

  test.each(cases)(
    "%sプレイを採点すること",
    (_, elapsedMs, withdrawalCount, speed, accuracy) => {
      const score = calculateNumberSnakePlayScore({
        elapsedMs,
        withdrawalCount,
        workload,
      });

      expect(score).toEqual({
        total: speed + accuracy,
        breakdown: { speed, accuracy },
      });
    },
  );
});
