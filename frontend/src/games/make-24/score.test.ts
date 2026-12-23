import {
  calculateMake24PlayScore,
  calculateMake24SpeedScoreRule,
  calculateMake24TimeDeltaMs,
} from "@/games/make-24/score";

const workload = { formStage: 1, averageFirstMoveMisses: 3 } as const;

describe("calculateMake24SpeedScoreRule", () => {
  test("試す1手目の数と形の段から基準時間を決め、その5倍を0点にすること", () => {
    const rule = calculateMake24SpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 24_750, zeroScoreMs: 123_750 });
  });

  const harderCases = [
    ["1手目を外す回数が多い", { ...workload, averageFirstMoveMisses: 7 }],
    ["形の段が高い", { ...workload, formStage: 2 }],
  ] as const;

  test.each(harderCases)("%s問題ほど、基準時間を長くすること", (_, harder) => {
    const rule = calculateMake24SpeedScoreRule(harder);

    expect(rule.fullScoreMs).toBe(34_750);
  });
});

describe("calculateMake24PlayScore", () => {
  test.each([
    [24_750, 100],
    [74_250, 50],
    [123_750, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculateMake24PlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculateMake24TimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateMake24TimeDeltaMs({ elapsedMs: 20_000, workload });

    expect(delta).toBe(-4_750);
  });
});
