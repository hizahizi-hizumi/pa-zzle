import { numberPyramidPlayRecordDisplay } from "@/games/number-pyramid/ui/play-record-display";

describe("numberPyramidPlayRecordDisplay", () => {
  const personalBestMetricIds =
    numberPyramidPlayRecordDisplay.definition.personalBestMetrics.map(
      ({ id }) => id,
    );

  test("自己ベストで比べる指標をすべて表示できること", () => {
    const metricIds = numberPyramidPlayRecordDisplay.metrics.map(
      ({ id }) => id,
    );

    expect(metricIds).toEqual(personalBestMetricIds);
  });

  const comparisonLabelCases = [
    ["1", "レベル 1"],
    ["5", "レベル 5"],
    ["easy", null],
  ] as const;

  test.each(comparisonLabelCases)(
    "比較条件 %s を利用者向けラベル %s へ変換すること",
    (comparisonKey, expected) => {
      const label =
        numberPyramidPlayRecordDisplay.getComparisonLabel(comparisonKey);

      expect(label).toBe(expected);
    },
  );
});
