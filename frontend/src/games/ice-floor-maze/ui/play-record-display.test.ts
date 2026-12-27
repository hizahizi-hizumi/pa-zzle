import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createIceFloorMazePlayRecord } from "@/games/ice-floor-maze/play-record";
import { iceFloorMazePlayRecordDisplay } from "@/games/ice-floor-maze/ui/play-record-display";

const record = createIceFloorMazePlayRecord({
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "3",
    seed: "0680g000100000000r0g3000cg80g10g01go0i00080g00204004i10200i0-32-48",
    conditions: { width: 10, height: 10 },
  },
  startedAt: 1_000,
  completedAt: 124_500,
  result: {
    elapsedMs: 123_500,
    moveCount: 20,
    undoCount: 2,
    restartCount: 1,
    optimalMoveCount: 15,
  },
});

function getFormattedMetric(metricId: string): string | null {
  const metricDisplay = iceFloorMazePlayRecordDisplay.metrics.find(
    (metric) => metric.id === metricId,
  );
  const value = getPlayRecordMetricValue(
    record,
    iceFloorMazePlayRecordDisplay.definition,
    metricId,
  );
  return metricDisplay && value !== null
    ? metricDisplay.formatValue(value)
    : null;
}

describe("iceFloorMazePlayRecordDisplay", () => {
  test("履歴と推移に共通の比較指標を表示できること", () => {
    const score = getFormattedMetric("play-score");
    const timeDelta = getFormattedMetric("time-delta-ms");
    const moveDelta = getFormattedMetric("move-delta");

    expect(score).toBe("86点");
    expect(timeDelta).toBe("+00:10");
    expect(moveDelta).toBe("+5手");
  });

  const comparisonLabelCases = [
    ["1", "レベル 1"],
    ["5", "レベル 5"],
    ["normal", null],
  ] as const;

  test.each(comparisonLabelCases)(
    "比較条件 %s を利用者向けラベル %s へ変換すること",
    (key, expected) => {
      const label = iceFloorMazePlayRecordDisplay.getComparisonLabel(key);

      expect(label).toBe(expected);
    },
  );
});
