import {
  calculatePackingPuzzlePlayScore,
  calculatePackingPuzzleSpeedScoreRule,
  calculatePackingPuzzleTimeDeltaMs,
} from "@/games/packing-puzzle/score";

const workload = { pieceCount: 5, rotationCount: 8 };

describe("calculatePackingPuzzleSpeedScoreRule", () => {
  test("ピースの数と回す回数から基準時間を決め、その3倍を0点にすること", () => {
    const rule = calculatePackingPuzzleSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 64_000, zeroScoreMs: 192_000 });
  });
});

describe("calculatePackingPuzzlePlayScore", () => {
  test.each([
    [64_000, 100],
    [128_000, 50],
    [192_000, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculatePackingPuzzlePlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculatePackingPuzzleTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculatePackingPuzzleTimeDeltaMs({
      elapsedMs: 60_000,
      workload,
    });

    expect(delta).toBe(-4_000);
  });
});
