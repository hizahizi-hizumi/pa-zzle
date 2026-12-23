import {
  calculatePearlLoopPlayScore,
  calculatePearlLoopSpeedFullScoreMs,
  calculatePearlLoopTimeDeltaMs,
} from "@/games/pearl-loop/score";

const shortWorkload = {
  threadCount: 28,
  pearlCount: 10,
  roundCount: 10,
  stallCount: 2,
  lookaheadCount: 0,
};
const longWorkload = {
  threadCount: 56,
  pearlCount: 18,
  roundCount: 24,
  stallCount: 9,
  lookaheadCount: 3,
};

describe("calculatePearlLoopSpeedFullScoreMs", () => {
  test.each([
    // 10 + 28×1 + 10×1.5 + 10×2.5 + 2×6 = 90秒。
    ["先読みの無い問題", shortWorkload, 90_000],
    // 10 + 56×1 + 18×1.5 + 24×2.5 + 6×6 + 3×30 = 279秒。
    ["先読みの要る問題", longWorkload, 279_000],
  ])(
    "%s の基準時間を、作業と読みの量から求め、先読みの回をつながりを見る回と重ねて数えないこと",
    (_, workload, expected) => {
      const fullScoreMs = calculatePearlLoopSpeedFullScoreMs(workload);

      expect(fullScoreMs).toBe(expected);
    },
  );
});

describe("calculatePearlLoopTimeDeltaMs", () => {
  test("基準時間より早く解くと負の差にすること", () => {
    const delta = calculatePearlLoopTimeDeltaMs({
      elapsedMs: 80_000,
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
