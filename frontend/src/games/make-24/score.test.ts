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
  test("考える量と式の長さから基準時間を決め、その5倍を0点にすること", () => {
    const rule = calculateMake24SpeedScoreRule(workload);

    expect(rule).toEqual({ fullScoreMs: 30_500, zeroScoreMs: 152_500 });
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
      { averageFirstCalculationMisses: 7 },
      42_500,
    ],
    ["形の段が高い", { formStage: 2 }, 42_500],
    ["いちばん意外な形の", { formStage: 5 }, 102_500],
    ["式が長い", { writtenTokenCount: 11 }, 32_000],
  ] as const;

  test.each(harderCases)(
    "%s 問題ほど、基準時間を長くすること",
    (_, harder, expected) => {
      const rule = calculateMake24SpeedScoreRule({ ...workload, ...harder });

      expect(rule.fullScoreMs).toBe(expected);
    },
  );
});

describe("calculateMake24PlayScore", () => {
  test.each([
    [30_500, 100],
    [91_500, 50],
    [152_500, 0],
  ])("%d ミリ秒で解くと %d 点にすること", (elapsedMs, expected) => {
    const score = calculateMake24PlayScore({ elapsedMs, workload });

    expect(score).toEqual({ total: expected, breakdown: { speed: expected } });
  });
});

describe("calculateMake24TimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateMake24TimeDeltaMs({ elapsedMs: 20_000, workload });

    expect(delta).toBe(-10_500);
  });
});
