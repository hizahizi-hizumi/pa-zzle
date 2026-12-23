import {
  calculatePearlLoopPlayScore,
  calculatePearlLoopSpeedFullScoreMs,
  calculatePearlLoopTimeDeltaMs,
} from "@/games/pearl-loop/score";

const shortWorkload = { threadCount: 28, pearlCount: 10 };
const longWorkload = { threadCount: 56, pearlCount: 18 };

describe("calculatePearlLoopSpeedFullScoreMs", () => {
  test.each([
    // 10 + 28×1.5 + 10×4 = 92秒。
    ["輪の短い問題", shortWorkload, 92_000],
    // 10 + 56×1.5 + 18×4 = 166秒。
    ["輪の長い問題", longWorkload, 166_000],
  ])(
    "%s の基準時間を、輪の長さと真珠の数から求めること",
    (_, workload, expected) => {
      const fullScoreMs = calculatePearlLoopSpeedFullScoreMs(workload);

      expect(fullScoreMs).toBe(expected);
    },
  );
});

describe("calculatePearlLoopTimeDeltaMs", () => {
  test("基準時間より早く解くと負の差にすること", () => {
    const delta = calculatePearlLoopTimeDeltaMs({
      elapsedMs: 82_000,
      workload: shortWorkload,
    });

    expect(delta).toBe(-10_000);
  });
});

describe("calculatePearlLoopPlayScore", () => {
  test.each([
    ["基準時間ちょうど", 1, 100],
    ["基準時間の2倍", 2, 50],
    ["基準時間の3倍", 3, 0],
    ["基準時間の4倍", 4, 0],
  ])(
    "%s のプレイを、作業の量が違う問題でも同じ点にすること",
    (_, ratio, expected) => {
      const totals = [shortWorkload, longWorkload].map(
        (workload) =>
          calculatePearlLoopPlayScore({
            elapsedMs: calculatePearlLoopSpeedFullScoreMs(workload) * ratio,
            workload,
          }).total,
      );

      expect(totals).toEqual([expected, expected]);
    },
  );
});
