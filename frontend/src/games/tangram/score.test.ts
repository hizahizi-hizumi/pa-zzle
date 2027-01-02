import {
  calculateTangramPlayScore,
  calculateTangramSpeedScoreRule,
  calculateTangramTimeDeltaMs,
} from "@/games/tangram/score";

const workload = { expectedMisplacementCount: 10 };

describe("calculateTangramSpeedScoreRule", () => {
  test("置き違える枚数の見込みから基準時間を決め、その3倍を0点にすること", () => {
    const rule = calculateTangramSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 120_000, zeroScoreMs: 360_000 });
  });
});

describe("calculateTangramPlayScore", () => {
  test.each([
    [120_999, 100],
    [240_000, 50],
    [360_000, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculateTangramPlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculateTangramTimeDeltaMs", () => {
  test.each([
    [119_999, -1_000],
    [120_999, 0],
    [121_000, 1_000],
  ])(
    "%d ミリ秒で解くと、秒で表示した時間と基準時間の差 %d ミリ秒を返すこと",
    (elapsedMs, expected) => {
      const delta = calculateTangramTimeDeltaMs({ elapsedMs, workload });

      expect(delta).toBe(expected);
    },
  );
});
