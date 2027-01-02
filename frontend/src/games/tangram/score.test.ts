import {
  calculateTangramPlayScore,
  calculateTangramSpeedScoreRule,
  calculateTangramTimeDeltaMs,
} from "@/games/tangram/score";

const workload = { hiddenCornerCount: 10 };

describe("calculateTangramSpeedScoreRule", () => {
  test("影の輪郭に見えない角の数から基準時間を決め、その3倍を0点にすること", () => {
    const rule = calculateTangramSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 110_000, zeroScoreMs: 330_000 });
  });
});

describe("calculateTangramPlayScore", () => {
  test.each([
    [110_999, 100],
    [220_000, 50],
    [330_000, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculateTangramPlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculateTangramTimeDeltaMs", () => {
  test.each([
    [109_999, -1_000],
    [110_999, 0],
    [111_000, 1_000],
  ])(
    "%d ミリ秒で解くと、秒で表示した時間と基準時間の差 %d ミリ秒を返すこと",
    (elapsedMs, expected) => {
      const delta = calculateTangramTimeDeltaMs({ elapsedMs, workload });

      expect(delta).toBe(expected);
    },
  );
});
