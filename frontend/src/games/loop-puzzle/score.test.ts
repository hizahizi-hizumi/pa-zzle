import {
  calculateLoopPuzzlePlayScore,
  calculateLoopPuzzleSpeedFullScoreMs,
  calculateLoopPuzzleTimeDeltaMs,
} from "@/games/loop-puzzle/score";

const lightWorkload = {
  lineCount: 30,
  basicStallCount: 1,
  lookaheadStallCount: 0,
};
const heavyWorkload = {
  lineCount: 72,
  basicStallCount: 5,
  lookaheadStallCount: 6,
};

describe("calculateLoopPuzzleSpeedFullScoreMs", () => {
  test.each([
    // 10 + 30×1.5 + 1×6 = 61秒。
    ["読みの少ない問題", lightWorkload, 61_000],
    // 10 + 72×1.5 + 5×6 + 6×20 = 268秒。
    ["先を読む問題", heavyWorkload, 268_000],
  ])(
    "%s の基準時間を、輪の長さと読みの量から求めること",
    (_, workload, expected) => {
      const fullScoreMs = calculateLoopPuzzleSpeedFullScoreMs(workload);

      expect(fullScoreMs).toBe(expected);
    },
  );
});

describe("calculateLoopPuzzleTimeDeltaMs", () => {
  test("基準時間より早く解くと負の差にすること", () => {
    const delta = calculateLoopPuzzleTimeDeltaMs({
      elapsedMs: 51_000,
      workload: lightWorkload,
    });

    expect(delta).toBe(-10_000);
  });
});

describe("calculateLoopPuzzlePlayScore", () => {
  test.each([
    ["基準時間ちょうど", 1, 100],
    ["基準時間の2倍", 2, 50],
    ["基準時間の3倍", 3, 0],
    ["基準時間の4倍", 4, 0],
  ])(
    "%s のプレイを、作業の量が違う問題でも同じ点にすること",
    (_, ratio, expected) => {
      const totals = [lightWorkload, heavyWorkload].map(
        (workload) =>
          calculateLoopPuzzlePlayScore({
            elapsedMs: calculateLoopPuzzleSpeedFullScoreMs(workload) * ratio,
            workload,
          }).total,
      );

      expect(totals).toEqual([expected, expected]);
    },
  );
});
