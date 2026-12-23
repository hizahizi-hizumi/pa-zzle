import { formatPackingPuzzleProblemFeatures } from "@/games/packing-puzzle/ui/problem-features";

describe("formatPackingPuzzleProblemFeatures", () => {
  test("枠の大きさと最長のピースを、単位を付けて示すこと", () => {
    const features = formatPackingPuzzleProblemFeatures({
      rowCount: 8,
      columnCount: 7,
      longestPieceLength: 4,
    });

    expect(features).toEqual([
      { label: "枠", value: "8行×7列" },
      { label: "最長のピース", value: "4マス" },
    ]);
  });
});
