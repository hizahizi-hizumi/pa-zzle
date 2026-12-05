import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createShuttleParkingPlayRecord } from "@/games/shuttle-parking/play-record";
import {
  decodeShuttleParkingPoolEntry,
  listShuttleParkingPoolEntries,
  restoreShuttleParkingPoolEntry,
} from "@/games/shuttle-parking/problem/problem-pool";
import {
  calculateShuttleParkingPlayScore,
  calculateShuttleParkingSpeedFullScoreMs,
} from "@/games/shuttle-parking/score";
import { shuttleParkingPlayRecordDisplay } from "@/games/shuttle-parking/ui/play-record-display";

const poolEntry = listShuttleParkingPoolEntries("2")[0]!;
const { problem, trapWeight } = restoreShuttleParkingPoolEntry(poolEntry);
// 記録の問題の事実は、記録した問題（問題集のレベル2の1問目）のもの。
const speedReference = {
  carCount: problem.lot.cars.length,
  passengerCount: problem.passengers.length,
  trapWeight,
};
// 基準時間を46秒過ぎて解いた記録。
const elapsedMs =
  calculateShuttleParkingSpeedFullScoreMs(speedReference) + 46_000;
const record = createShuttleParkingPlayRecord({
  difficulty: "2",
  problemIdentity: decodeShuttleParkingPoolEntry(poolEntry),
  speedReference,
  startedAt: 1_000,
  completedAt: 1_000 + elapsedMs,
  result: {
    elapsedMs,
    // 罠に1回入って戻したので、全部の車より1台多く出している。
    exitCount: problem.lot.cars.length + 1,
    blockedExitCount: 0,
    trapCount: 1,
    trapMoveNumbers: [4],
    undoCount: 1,
    restartCount: 0,
  },
});

function getFormattedMetric(metricId: string): string | null {
  const metricDisplay = shuttleParkingPlayRecordDisplay.metrics.find(
    (metric) => metric.id === metricId,
  );
  const value = getPlayRecordMetricValue(
    record,
    shuttleParkingPlayRecordDisplay.definition,
    metricId,
  );
  return metricDisplay && value !== null
    ? metricDisplay.formatValue(value)
    : null;
}

describe("shuttleParkingPlayRecordDisplay", () => {
  test.each([
    ["2", "レベル 2"],
    ["unknown", null],
  ] as const)("難易度 %s を %s と示すこと", (comparisonKey, expected) => {
    const label =
      shuttleParkingPlayRecordDisplay.getComparisonLabel(comparisonKey);

    expect(label).toBe(expected);
  });

  test("履歴と推移に共通の比較指標を表示できること", () => {
    const score = getFormattedMetric("play-score");
    const timeDelta = getFormattedMetric("time-delta-ms");
    const traps = getFormattedMetric("trap-count");

    expect(score).toBe(
      `${calculateShuttleParkingPlayScore({ speedReference, elapsedMs, trapCount: 1 }).total}点`,
    );
    expect(timeDelta).toBe("+00:46");
    expect(traps).toBe("1回");
  });
});
