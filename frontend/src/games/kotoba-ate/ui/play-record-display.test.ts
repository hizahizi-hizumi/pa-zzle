import { kotobaAtePlayRecordDisplay } from "@/games/kotoba-ate/ui/play-record-display";

describe("kotobaAtePlayRecordDisplay", () => {
  test.each([
    ["3", "レベル 3"],
    ["unknown", null],
  ])("比較条件 %s を利用者向けの名前 %s にすること", (key, expected) => {
    const label = kotobaAtePlayRecordDisplay.getComparisonLabel(key);

    expect(label).toBe(expected);
  });

  test("スコア、時間の順に比べること", () => {
    const labels = kotobaAtePlayRecordDisplay.metrics.map(({ id }) => id);

    expect(labels).toEqual(["play-score", "time-delta-ms"]);
  });
});
