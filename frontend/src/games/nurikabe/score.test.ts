import type { NurikabeSolveWorkload } from "@/games/nurikabe/problem/problem";
import {
  calculateNurikabePlayScore,
  calculateNurikabeSpeedFullScoreMs,
  calculateNurikabeTimeDeltaMs,
} from "@/games/nurikabe/score";

/** L1 の代表の問題（7×7、数字の合計15）の作業の量。 */
const workload: NurikabeSolveWorkload = { seaCellCount: 34 };
const fullScoreMs = 117_000;

describe("calculateNurikabeSpeedFullScoreMs", () => {
  test("盤面把握15秒に、塗る海のマス1つ3秒を足すこと", () => {
    const speedFullScoreMs = calculateNurikabeSpeedFullScoreMs(workload);

    expect(speedFullScoreMs).toBe(fullScoreMs);
  });
});

describe("calculateNurikabeTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const delta = calculateNurikabeTimeDeltaMs({
      elapsedMs: fullScoreMs - 10_000,
      workload,
    });

    expect(delta).toBe(-10_000);
  });
});

describe("calculateNurikabePlayScore", () => {
  test("海を消さずに基準時間内に解いたプレイを満点にすること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: fullScoreMs,
      seaErasureCount: 0,
      workload,
    });

    expect(score).toEqual({
      total: 100,
      breakdown: { accuracy: 60, speed: 40 },
    });
  });

  test("海を消したマス1つごとに正確さを5点下げること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: fullScoreMs,
      seaErasureCount: 3,
      workload,
    });

    expect(score.breakdown.accuracy).toBe(45);
  });

  test("正確さを0点より下げないこと", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: fullScoreMs,
      seaErasureCount: 20,
      workload,
    });

    expect(score.breakdown.accuracy).toBe(0);
  });

  test("基準時間の2倍かかったプレイの速さを0点にすること", () => {
    const score = calculateNurikabePlayScore({
      elapsedMs: fullScoreMs * 2,
      seaErasureCount: 0,
      workload,
    });

    expect(score.breakdown.speed).toBe(0);
  });
});
