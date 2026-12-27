import {
  calculatePackingPuzzlePlayScore,
  calculatePackingPuzzleSpeedScoreRule,
  calculatePackingPuzzleTimeDeltaMs,
} from "@/games/packing-puzzle/score";

const workload = {
  pieceCount: 5,
  rotationCount: 7,
  lookaheadStepCount: 1,
  imaginedPlacementCount: 8,
};

describe("calculatePackingPuzzleSpeedScoreRule", () => {
  test("作業の量と読みの量から基準時間を決め、その3倍を0点にすること", () => {
    const rule = calculatePackingPuzzleSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 60_000, zeroScoreMs: 180_000 });
  });
});

describe("calculatePackingPuzzlePlayScore", () => {
  test.each([
    [60_999, 100],
    [120_000, 50],
    [180_000, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculatePackingPuzzlePlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculatePackingPuzzleTimeDeltaMs", () => {
  test.each([
    [59_999, -1_000],
    [60_999, 0],
    [61_000, 1_000],
  ])(
    "%d ミリ秒で解くと、秒で表示した時間と基準時間の差 %d ミリ秒を返すこと",
    (elapsedMs, expected) => {
      const delta = calculatePackingPuzzleTimeDeltaMs({ elapsedMs, workload });

      expect(delta).toBe(expected);
    },
  );
});
