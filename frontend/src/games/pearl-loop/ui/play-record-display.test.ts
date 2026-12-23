import { pearlLoopPlayRecordDisplay } from "@/games/pearl-loop/ui/play-record-display";

describe("pearlLoopPlayRecordDisplay", () => {
  const personalBestMetricIds =
    pearlLoopPlayRecordDisplay.definition.personalBestMetrics.map(
      ({ id }) => id,
    );

  test("自己ベストで比べる指標をすべて表示できること", () => {
    const metricIds = pearlLoopPlayRecordDisplay.metrics.map(({ id }) => id);

    expect(metricIds).toEqual(personalBestMetricIds);
  });

  test.each([
    ["1", "レベル 1"],
    ["easy", null],
  ] as const)(
    "比較条件 %s を利用者向けラベル %s へ変換すること",
    (comparisonKey, expected) => {
      const label =
        pearlLoopPlayRecordDisplay.getComparisonLabel(comparisonKey);

      expect(label).toBe(expected);
    },
  );
});
