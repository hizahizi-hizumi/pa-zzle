import { formatPackingPuzzleProblemFeatures } from "@/games/packing-puzzle/ui/problem-features";

describe("formatPackingPuzzleProblemFeatures", () => {
  test("絞り込みに使う特徴とピースの数を、単位を付けて示すこと", () => {
    const features = formatPackingPuzzleProblemFeatures({
      rowCount: 8,
      columnCount: 7,
      innerClosedGroupCount: 2,
      longestPieceLength: 4,
      pieceCount: 9,
    });

    expect(features).toEqual([
      { label: "枠", value: "8行×7列" },
      { label: "内側のマスの無い所", value: "2か所" },
      { label: "最長のピース", value: "4マス" },
      { label: "ピース", value: "9個" },
    ]);
  });
});
