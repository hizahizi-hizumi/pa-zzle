import { nurikabePlayRecordDisplay } from "@/games/nurikabe/ui/play-record-display";

describe("nurikabePlayRecordDisplay", () => {
  const personalBestMetricIds =
    nurikabePlayRecordDisplay.definition.personalBestMetrics.map(
      ({ id }) => id,
    );
  const comparisonLabelCases = [
    ["1", "レベル 1"],
    ["5", "レベル 5"],
    ["easy", null],
  ] as const;

  test("自己ベストで比べる指標をすべて表示できること", () => {
    const metricIds = nurikabePlayRecordDisplay.metrics.map(({ id }) => id);

    expect(metricIds).toEqual(personalBestMetricIds);
  });

  test.each(comparisonLabelCases)(
    "比較条件 %s を利用者向けラベル %s へ変換すること",
    (comparisonKey, expected) => {
      const label = nurikabePlayRecordDisplay.getComparisonLabel(comparisonKey);

      expect(label).toBe(expected);
    },
  );
});
