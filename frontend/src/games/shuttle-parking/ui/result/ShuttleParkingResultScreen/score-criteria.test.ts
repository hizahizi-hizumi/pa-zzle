import type { ShuttleParkingResult } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import { getShuttleParkingScoreCriteria } from "@/games/shuttle-parking/ui/result/ShuttleParkingResultScreen/score-criteria";

describe("getShuttleParkingScoreCriteria", () => {
  // 車12台・乗客31人・罠の結果が6人先に出る問題。基準時間は 30秒 + 60秒 + 31秒 + 12秒 = 133秒。
  const result: ShuttleParkingResult = {
    elapsedMs: 136_000,
    exitCount: 13,
    blockedExitCount: 0,
    trapCount: 1,
    trapMoveNumbers: [4],
    undoCount: 1,
    restartCount: 0,
    speedReference: { carCount: 12, passengerCount: 31, trapWeight: 6 },
    speedRule: { fullScoreMs: 133_000, zeroScoreMs: 266_000 },
    timeDeltaMs: 3_000,
    score: { total: 87, breakdown: { accuracy: 48, speed: 39 } },
  };

  test("正確さの基準に、罠（全員を送り出せなくなる車）を出した回数の減点を示すこと", () => {
    const [accuracy] = getShuttleParkingScoreCriteria(result);

    expect(accuracy?.description).toBe(
      "60点から、罠（全員を送り出せなくなる車）を出した1回につき12点を減らす。",
    );
  });

  test("速さの基準時間の式に、車・乗客・先読みの項を示すこと", () => {
    const [, speed] = getShuttleParkingScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握30秒 + 車12台 × 5秒 + 乗客31人 × 1秒 + 先読み6人 × 2秒。",
    );
    expect(speed?.description).toContain("合計は秒に切り上げる。");
  });

  test("先読みの人数は上限までを数え、その注記を示すこと", () => {
    const [, speed] = getShuttleParkingScoreCriteria({
      ...result,
      speedReference: { ...result.speedReference, trapWeight: 25 },
    });

    expect(speed?.description).toContain("先読み20人 × 2秒");
    expect(speed?.description).toContain("先読みは20人までを数える。");
  });

  test("罠の無い問題では、先読みの項を出さないこと", () => {
    const [, speed] = getShuttleParkingScoreCriteria({
      ...result,
      speedReference: { ...result.speedReference, trapWeight: 0 },
    });

    expect(speed?.description).not.toContain("先読み");
  });
});
