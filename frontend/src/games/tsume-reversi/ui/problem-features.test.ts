import { formatTsumeReversiProblemFeatures } from "@/games/tsume-reversi/ui/problem-features";

describe("formatTsumeReversiProblemFeatures", () => {
  test("空いている角と白い石の数を示すこと", () => {
    const features = formatTsumeReversiProblemFeatures({
      emptyCornerCount: 2,
      whiteStoneCount: 9,
    });

    expect(features).toEqual([
      { label: "空いている角", value: "2か所" },
      { label: "白い石", value: "9個" },
    ]);
  });
});
