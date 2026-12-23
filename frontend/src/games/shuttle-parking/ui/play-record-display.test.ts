import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createShuttleParkingPlayRecord } from "@/games/shuttle-parking/play-record";
import {
  listShuttleParkingPoolEntries,
  restoreShuttleParkingSeed,
} from "@/games/shuttle-parking/problem/problem-pool";
import {
  calculateShuttleParkingPlayScore,
  calculateShuttleParkingSpeedFullScoreMs,
} from "@/games/shuttle-parking/score";
import { shuttleParkingPlayRecordDisplay } from "@/games/shuttle-parking/ui/play-record-display";

const { problem, identity: problemIdentity } = restoreShuttleParkingSeed(
  listShuttleParkingPoolEntries("2")[0]!,
);
const speedReference = {
  carCount: problem.lot.cars.length,
  passengerCount: problem.passengers.length,
};
const elapsedMs =
  calculateShuttleParkingSpeedFullScoreMs(speedReference) + 46_000;
const record = createShuttleParkingPlayRecord({
  difficulty: "2",
  problemIdentity,
  speedReference,
  startedAt: 1_000,
  completedAt: 1_000 + elapsedMs,
  result: {
    elapsedMs,
    // 手詰まりから1台戻したので、全部の車より1台多く出している。
    exitCount: problem.lot.cars.length + 1,
    blockedExitCount: 0,
    stuckCount: 1,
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
    const stuck = getFormattedMetric("stuck-count");

    expect(score).toBe(
      `${calculateShuttleParkingPlayScore({ speedReference, elapsedMs, stuckCount: 1 }).total}点`,
    );
    expect(timeDelta).toBe("+00:46");
    expect(stuck).toBe("1回");
  });
});
