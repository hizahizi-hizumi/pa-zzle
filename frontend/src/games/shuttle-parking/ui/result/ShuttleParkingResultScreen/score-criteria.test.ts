import type { ShuttleParkingResult } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import { getShuttleParkingScoreCriteria } from "@/games/shuttle-parking/ui/result/ShuttleParkingResultScreen/score-criteria";

describe("getShuttleParkingScoreCriteria", () => {
  // 車12台・乗客31人の問題。基準時間は 30秒 + 60秒 + 31秒 = 121秒。
  const result: ShuttleParkingResult = {
    elapsedMs: 124_000,
    exitCount: 13,
    blockedExitCount: 0,
    stuckCount: 1,
    undoCount: 1,
    restartCount: 0,
    speedReference: { carCount: 12, passengerCount: 31 },
    speedRule: { fullScoreMs: 121_000, zeroScoreMs: 242_000 },
    timeDeltaMs: 3_000,
    score: { total: 87, breakdown: { accuracy: 48, speed: 39 } },
  };

  test("正確さの基準に、手詰まりの減点と、数えない場合を示すこと", () => {
    const [accuracy] = getShuttleParkingScoreCriteria(result);

    expect(accuracy?.description).toBe(
      "60点から、手詰まりになった1回につき12点を減らす。手詰まりになる前に戻したときは数えない。",
    );
  });

  test("速さの基準時間の式に、車と乗客の項を示すこと", () => {
    const [, speed] = getShuttleParkingScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握30秒 + 車12台 × 5秒 + 乗客31人 × 1秒。",
    );
  });
});
