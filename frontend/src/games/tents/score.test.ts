import {
  calculateTentsPlayScore,
  calculateTentsSpeedFullScoreMs,
  calculateTentsSpeedScoreRule,
  calculateTentsTimeDeltaMs,
} from "@/games/tents/score";

const workload = {
  treeCount: 9,
  basicRoundCount: 5,
  stallCount: 1,
  pairingStallCount: 1,
  combiningStallCount: 0,
};
const fullScoreMs = 100_000;

describe("calculateTentsSpeedFullScoreMs", () => {
  test("盤面把握10秒に、木1本につき10秒を足すこと", () => {
    const result = calculateTentsSpeedFullScoreMs(workload);

    expect(result).toBe(fullScoreMs);
  });
});

describe("calculateTentsSpeedScoreRule", () => {
  test("基準時間の2倍で0点になる規則を返すこと", () => {
    const result = calculateTentsSpeedScoreRule(workload);

    expect(result).toEqual({ fullScoreMs, zeroScoreMs: fullScoreMs * 2 });
  });
});

describe("calculateTentsTimeDeltaMs", () => {
  test("基準時間より速いクリアを負の差にすること", () => {
    const result = calculateTentsTimeDeltaMs({ elapsedMs: 80_000, workload });

    expect(result).toBe(-20_000);
  });
});

describe("calculateTentsPlayScore", () => {
  test("基準時間内に外さずに解いたプレイを、正確さ60点と速さ40点の満点にすること", () => {
    const result = calculateTentsPlayScore({
      elapsedMs: fullScoreMs,
      removedTentCount: 0,
      workload,
    });

    expect(result).toEqual({
      total: 100,
      breakdown: { accuracy: 60, speed: 40 },
    });
  });

  const accuracyCases = [
    [2, 50],
    [13, 0],
  ] as const;

  test.each(accuracyCases)(
    "外したテント %s個につき5点ずつ減らし、0点より下げないこと",
    (removedTentCount, expected) => {
      const { breakdown } = calculateTentsPlayScore({
        elapsedMs: fullScoreMs,
        removedTentCount,
        workload,
      });

      expect(breakdown.accuracy).toBe(expected);
    },
  );
});
