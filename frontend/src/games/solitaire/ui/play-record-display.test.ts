import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createSolitairePlayRecord } from "@/games/solitaire/play-record";
import {
  listSolitairePoolEntries,
  restoreSolitairePoolEntry,
} from "@/games/solitaire/problem/problem-pool";
import { solitairePlayRecordDisplay } from "@/games/solitaire/ui/play-record-display";

// 組札へ運ぶほかの手が20手の配り方の基準時間267秒を133.5秒超え、取り消した手3手。速さ30点・安定性51点。
const record = createSolitairePlayRecord({
  difficulty: "2",
  problemIdentity: restoreSolitairePoolEntry(listSolitairePoolEntries("2")[0]!)
    .identity,
  startedAt: 1_000,
  completedAt: 401_500,
  result: {
    elapsedMs: 400_500,
    moveCount: 150,
    undoCount: 5,
    restartCount: 1,
    retractedMoveCount: 3,
    workload: { extraMoveCount: 20 },
  },
});

function getFormattedMetric(metricId: string): string | null {
  const metricDisplay = solitairePlayRecordDisplay.metrics.find(
    (metric) => metric.id === metricId,
  );
  const value = getPlayRecordMetricValue(
    record,
    solitairePlayRecordDisplay.definition,
    metricId,
  );
  return metricDisplay && value !== null
    ? metricDisplay.formatValue(value)
    : null;
}

describe("solitairePlayRecordDisplay", () => {
  test("履歴と推移に共通の比較指標を表示できること", () => {
    const score = getFormattedMetric("play-score");
    const timeDelta = getFormattedMetric("time-delta-ms");

    expect(score).toBe("81点");
    expect(timeDelta).toBe("+02:13");
  });

  const comparisonLabelCases = [
    ["1", "レベル 1"],
    ["5", "レベル 5"],
    ["normal", null],
  ] as const;

  test.each(comparisonLabelCases)(
    "比較条件 %s を利用者向けラベル %s へ変換すること",
    (key, expected) => {
      const label = solitairePlayRecordDisplay.getComparisonLabel(key);

      expect(label).toBe(expected);
    },
  );
});
