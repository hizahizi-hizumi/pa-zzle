import { difficultyLevels } from "@/games/difficulty";
import {
  listMake24PoolEntries,
  toMake24PooledProblem,
} from "@/games/make-24/problem/problem-pool";
import {
  calculateMake24PlayScore,
  calculateMake24SpeedScoreRule,
  calculateMake24TimeDeltaMs,
} from "@/games/make-24/score";

const workload = {
  formStage: 1,
  averageFirstCalculationMisses: 3,
  writtenTokenCount: 9,
} as const;

describe("calculateMake24SpeedScoreRule", () => {
  test("思い浮かべる最初の計算の数と形の段から基準時間を決め、その5倍を0点にすること", () => {
    const rule = calculateMake24SpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 24_800, zeroScoreMs: 124_000 });
  });

  test("問題集のどの問題でも、基準時間を0.1秒の単位にすること", () => {
    const fullScoreTimes = difficultyLevels
      .flatMap(({ id }) => listMake24PoolEntries(id))
      .map(
        (entry) =>
          calculateMake24SpeedScoreRule(toMake24PooledProblem(entry).workload)
            .fullScoreMs,
      );

    const fractional = fullScoreTimes.filter((ms) => ms % 100 !== 0);

    expect(fullScoreTimes.length).toBeGreaterThan(0);
    expect(fractional).toEqual([]);
  });

  const harderCases = [
    [
      "最初の計算を外す回数が多い",
      { ...workload, averageFirstCalculationMisses: 7 },
    ],
    ["形の段が高い", { ...workload, formStage: 2 }],
  ] as const;

  test.each(harderCases)("%s問題ほど、基準時間を長くすること", (_, harder) => {
    const rule = calculateMake24SpeedScoreRule(harder);

    expect(rule.fullScoreMs).toBe(34_800);
  });
});

describe("calculateMake24PlayScore", () => {
  test.each([
    [24_800, 100],
    [74_400, 50],
    [124_000, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculateMake24PlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculateMake24TimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateMake24TimeDeltaMs({ elapsedMs: 20_000, workload });

    expect(delta).toBe(-4_800);
  });
});
