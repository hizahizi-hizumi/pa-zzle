import type { NurikabeSolveWorkload } from "@/games/nurikabe/problem/problem";
import {
  _private,
  calculateNurikabePlayScore,
  calculateNurikabeTimeDeltaMs,
} from "@/games/nurikabe/score";

const { calculateNurikabeSpeedFullScoreMs } = _private;

// レベル 1 とレベル 5 の問題集の中ほどの作業の量。
const lightWorkload: NurikabeSolveWorkload = {
  seaCellCount: 31,
  roundCount: 12,
  hardRoundCount: 0,
};
const lightFullScoreMs = 101_000;

const heavyWorkload: NurikabeSolveWorkload = {
  seaCellCount: 63,
  roundCount: 30,
  hardRoundCount: 7,
};

describe("calculateNurikabeSpeedFullScoreMs", () => {
  const cases = [
    ["盤を広く読む局面の無い", lightWorkload, lightFullScoreMs],
    ["盤を広く読む局面のある", heavyWorkload, 243_000],
  ] as const;

  test.each(cases)(
    "%s問題で、盤面把握15秒に、塗る海1マス2秒・局面1つ2秒・盤を広く読む局面1つ6秒を足すこと",
    (_, workload, expected) => {
      const speedFullScoreMs = calculateNurikabeSpeedFullScoreMs(workload);

      expect(speedFullScoreMs).toBe(expected);
    },
  );
});

describe("calculateNurikabeTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const delta = calculateNurikabeTimeDeltaMs({
      elapsedMs: lightFullScoreMs - 10_000,
      workload: lightWorkload,
    });

    expect(delta).toBe(-10_000);
  });
});

describe("calculateNurikabePlayScore", () => {
  test("海を消さずに基準時間内に解いたプレイを満点にすること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: lightFullScoreMs,
      seaErasureCount: 0,
      workload: lightWorkload,
    });

    expect(score).toEqual({
      total: 100,
      breakdown: { accuracy: 60, speed: 40 },
    });
  });

  const accuracyCases = [
    [3, 45],
    [20, 0],
  ] as const;

  test.each(accuracyCases)(
    "海を %i マス消したプレイの正確さを、1マスにつき5点、0点を下限に減点して %i 点にすること",
    (seaErasureCount, expected) => {
      const score = calculateNurikabePlayScore({
        elapsedMs: lightFullScoreMs,
        seaErasureCount,
        workload: lightWorkload,
      });

      expect(score.breakdown.accuracy).toBe(expected);
    },
  );

  test("基準時間の2倍かかったプレイの速さを0点にすること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: lightFullScoreMs * 2,
      seaErasureCount: 0,
      workload: lightWorkload,
    });

    expect(score.breakdown.speed).toBe(0);
  });

  describe("同じ問題を、遅く読み切ったプレイと速く試し塗りを重ねたプレイの場合", () => {
    const fullScoreMs = calculateNurikabeSpeedFullScoreMs(heavyWorkload);
    const slowReading = {
      elapsedMs: fullScoreMs * 1.5,
      seaErasureCount: 0,
      workload: heavyWorkload,
    };
    const fastTrying = {
      elapsedMs: fullScoreMs * 0.8,
      seaErasureCount: 8,
      workload: heavyWorkload,
    };

    test("読み切ったプレイの方を高くすること", () => {
      const slowReadingScore = calculateNurikabePlayScore(slowReading);
      const fastTryingScore = calculateNurikabePlayScore(fastTrying);

      expect(slowReadingScore.total).toBeGreaterThan(fastTryingScore.total);
    });
  });
});
