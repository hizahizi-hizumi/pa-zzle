import { formatNumberPyramidProblemFeatures } from "@/games/number-pyramid/ui/problem-features";

describe("formatNumberPyramidProblemFeatures", () => {
  test("下の段のマスの数と、最初からある数の個数と、そのうち最大の数を示すこと", () => {
    const features = formatNumberPyramidProblemFeatures({
      baseSize: 5,
      clueCount: 4,
      largestClue: 101,
    });

    expect(features).toEqual([
      { label: "下の段", value: "5マス" },
      { label: "最初の数", value: "4個" },
      { label: "見えている最大の数", value: "101" },
    ]);
  });
});
