import { getGameResultLevel } from "@/games/result";
import {
  calculateShuttleParkingPlayScore,
  calculateShuttleParkingSpeedFullScoreMs,
  calculateShuttleParkingTimeDeltaMs,
  SHUTTLE_PARKING_SCORE_MAXIMUMS,
} from "@/games/shuttle-parking/score";

// 車12台・列30人の問題。基準時間は 30 + 12×5 + 30×1 = 120秒。
const speedReference = { carCount: 12, passengerCount: 30 };

describe("calculateShuttleParkingSpeedFullScoreMs", () => {
  test("盤面把握に、車と列の人数に応じた時間を足すこと", () => {
    const fullScoreMs = calculateShuttleParkingSpeedFullScoreMs(speedReference);

    expect(fullScoreMs).toBe(30_000 + 12 * 5_000 + 30 * 1_000);
  });
});

describe("calculateShuttleParkingPlayScore", () => {
  test("手詰まりにならず基準時間内に解くと満点になること", () => {
    const score = calculateShuttleParkingPlayScore({
      speedReference,
      elapsedMs: 120_000,
      stuckCount: 0,
    });

    expect(score.total).toBe(100);
  });

  test("手詰まりの回数ごとに正確さを減らし、0点より下げないこと", () => {
    const scores = [1, 2, 5].map(
      (stuckCount) =>
        calculateShuttleParkingPlayScore({
          speedReference,
          elapsedMs: 120_000,
          stuckCount,
        }).breakdown.accuracy,
    );

    expect(scores).toEqual([48, 36, 0]);
  });

  test("基準時間の2倍で速さが0点になること", () => {
    const score = calculateShuttleParkingPlayScore({
      speedReference,
      elapsedMs: 2 * calculateShuttleParkingSpeedFullScoreMs(speedReference),
      stuckCount: 0,
    });

    expect(score.breakdown.speed).toBe(0);
    expect(score.total).toBe(SHUTTLE_PARKING_SCORE_MAXIMUMS.accuracy);
  });

  describe("解き方の代表例の場合", () => {
    // 押し間違いは待ったで戻すので、戻した分だけ時間がかかる。
    const plays = {
      readThrough: { elapsedMs: 120_000, stuckCount: 0 },
      undoSlip: { elapsedMs: 140_000, stuckCount: 0 },
      stuckOnce: { elapsedMs: 120_000, stuckCount: 1 },
      trialAndBacktrack: { elapsedMs: 200_000, stuckCount: 2 },
    };
    const totals = Object.fromEntries(
      Object.entries(plays).map(([name, play]) => [
        name,
        calculateShuttleParkingPlayScore({ speedReference, ...play }).total,
      ]),
    ) as Record<keyof typeof plays, number>;

    test("手詰まりにならないプレイを最も高く評価すること", () => {
      expect(getGameResultLevel(totals.readThrough)).toBe("perfect");
    });

    test("押し間違いを待ったで戻しても、手詰まりにならなければ great に残ること", () => {
      expect(getGameResultLevel(totals.undoSlip)).toBe("great");
    });

    test("1回手詰まりになると、基準時間内に解いても great に届かないこと", () => {
      expect(getGameResultLevel(totals.stuckOnce)).toBe("good");
    });

    test("手詰まりを重ねるプレイを、1回のプレイより下げること", () => {
      expect(totals.trialAndBacktrack).toBeLessThan(totals.stuckOnce);
      expect(getGameResultLevel(totals.trialAndBacktrack)).toBe("clear");
    });
  });
});

describe("calculateShuttleParkingTimeDeltaMs", () => {
  test("基準時間との差を返すこと", () => {
    const delta = calculateShuttleParkingTimeDeltaMs({
      speedReference,
      elapsedMs: 140_000,
    });

    expect(delta).toBe(140_000 - 120_000);
  });
});
