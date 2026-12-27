import { packingPuzzlePlayRecordDisplay } from "@/games/packing-puzzle/ui/play-record-display";

describe("packingPuzzlePlayRecordDisplay", () => {
  const personalBestMetricIds =
    packingPuzzlePlayRecordDisplay.definition.personalBestMetrics.map(
      ({ id }) => id,
    );

  test("自己ベストで比べる指標をすべて表示できること", () => {
    const metricIds = packingPuzzlePlayRecordDisplay.metrics.map(
      ({ id }) => id,
    );

    expect(metricIds).toEqual(personalBestMetricIds);
  });

  const comparisonLabelCases = [
    ["1", "レベル 1"],
    ["easy", null],
  ] as const;

  test.each(comparisonLabelCases)(
    "比較条件 %s を利用者向けラベル %s へ変換すること",
    (comparisonKey, expected) => {
      const label =
        packingPuzzlePlayRecordDisplay.getComparisonLabel(comparisonKey);

      expect(label).toBe(expected);
    },
  );
});
