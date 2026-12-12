import type { NurikabeSolveWorkload } from "@/games/nurikabe/problem/problem";
import {
  calculateNurikabePlayScore,
  calculateNurikabeSpeedFullScoreMs,
  calculateNurikabeTimeDeltaMs,
} from "@/games/nurikabe/score";

/** L1 の中ほどの問題（7×7）の作業の量。上の段を使わない。 */
const lightWorkload: NurikabeSolveWorkload = {
  seaCellCount: 31,
  roundCount: 12,
  hardRoundCount: 0,
};
const lightFullScoreMs = 101_000;

/** L5 の中ほどの問題（10×10）の作業の量。 */
const heavyWorkload: NurikabeSolveWorkload = {
  seaCellCount: 63,
  roundCount: 30,
  hardRoundCount: 7,
};

describe("calculateNurikabeSpeedFullScoreMs", () => {
  test("盤面把握15秒に、塗る海1マス2秒・段1つ2秒・上の段1つ6秒を足すこと", () => {
    expect(calculateNurikabeSpeedFullScoreMs(lightWorkload)).toBe(
      lightFullScoreMs,
    );
    expect(calculateNurikabeSpeedFullScoreMs(heavyWorkload)).toBe(243_000);
  });

  test("塗る海の数が同じでも、上の段の読みが多い問題の基準時間を長くすること", () => {
    const lessReading = calculateNurikabeSpeedFullScoreMs({
      seaCellCount: 63,
      roundCount: 29,
      hardRoundCount: 5,
    });

    expect(calculateNurikabeSpeedFullScoreMs(heavyWorkload)).toBeGreaterThan(
      lessReading,
    );
  });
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

  test("海を消したマス1つごとに正確さを5点下げること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: lightFullScoreMs,
      seaErasureCount: 3,
      workload: lightWorkload,
    });

    expect(score.breakdown.accuracy).toBe(45);
  });

  test("正確さを0点より下げないこと", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: lightFullScoreMs,
      seaErasureCount: 20,
      workload: lightWorkload,
    });

    expect(score.breakdown.accuracy).toBe(0);
  });

  test("基準時間の2倍かかったプレイの速さを0点にすること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: lightFullScoreMs * 2,
      seaErasureCount: 0,
      workload: lightWorkload,
    });

    expect(score.breakdown.speed).toBe(0);
  });

  test("押し間違いを1マス直しただけのプレイを、満点の1つ下の評価段階に留めること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: lightFullScoreMs,
      seaErasureCount: 1,
      workload: lightWorkload,
    });

    expect(score.total).toBe(95);
  });

  test("速さが同じなら、海を消さずに読み切ったプレイを試し塗りを戻したプレイより高くすること", () => {
    const elapsedMs = calculateNurikabeSpeedFullScoreMs(heavyWorkload);
    const read = calculateNurikabePlayScore({
      elapsedMs,
      seaErasureCount: 0,
      workload: heavyWorkload,
    });
    const tried = calculateNurikabePlayScore({
      elapsedMs,
      seaErasureCount: 4,
      workload: heavyWorkload,
    });

    expect(read.total).toBeGreaterThan(tried.total);
  });

  test("読み切ったプレイを、速く試し塗りを重ねたプレイより遅くても高くすること", () => {
    const fullScoreMs = calculateNurikabeSpeedFullScoreMs(heavyWorkload);
    const slowReader = calculateNurikabePlayScore({
      elapsedMs: fullScoreMs * 1.5,
      seaErasureCount: 0,
      workload: heavyWorkload,
    });
    const fastTrier = calculateNurikabePlayScore({
      elapsedMs: fullScoreMs * 0.8,
      seaErasureCount: 8,
      workload: heavyWorkload,
    });

    expect(slowReader.total).toBeGreaterThan(fastTrier.total);
  });
});
