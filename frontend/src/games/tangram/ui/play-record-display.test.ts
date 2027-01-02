import { tangramPlayRecordDisplay } from "@/games/tangram/ui/play-record-display";

describe("tangramPlayRecordDisplay", () => {
  const personalBestMetricIds =
    tangramPlayRecordDisplay.definition.personalBestMetrics.map(({ id }) => id);

  test("自己ベストで比べる指標をすべて表示できること", () => {
    const metricIds = tangramPlayRecordDisplay.metrics.map(({ id }) => id);

    expect(metricIds).toEqual(personalBestMetricIds);
  });

  const comparisonLabelCases = [
    ["1", "レベル 1"],
    ["easy", null],
  ] as const;

  test.each(comparisonLabelCases)(
    "比較条件 %s を利用者向けラベル %s へ変換すること",
    (comparisonKey, expected) => {
      const label = tangramPlayRecordDisplay.getComparisonLabel(comparisonKey);

      expect(label).toBe(expected);
    },
  );
});
