import {
  calculateFukumenzanPlayScore,
  calculateFukumenzanSpeedScoreRule,
  calculateFukumenzanTimeDeltaMs,
} from "@/games/fukumenzan/score";

const workload = { letterCount: 5, letterCellCount: 10, splitCount: 0 };

describe("calculateFukumenzanSpeedScoreRule", () => {
  test("文字の種類と式の文字の数から基準時間を決め、その3倍を0点にすること", () => {
    const rule = calculateFukumenzanSpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 125_000, zeroScoreMs: 375_000 });
  });

  test("場合分け1回ごとに、基準時間へ30秒を足すこと", () => {
    const rule = calculateFukumenzanSpeedScoreRule({
      ...workload,
      splitCount: 2,
    });

    expect(rule.fullScoreMs).toBe(185_000);
  });
});

describe("calculateFukumenzanPlayScore", () => {
  test.each([
    [125_000, 100],
    [150_000, 90],
    [375_000, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculateFukumenzanPlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculateFukumenzanTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateFukumenzanTimeDeltaMs({
      elapsedMs: 120_000,
      workload,
    });

    expect(delta).toBe(-5_000);
  });
});
