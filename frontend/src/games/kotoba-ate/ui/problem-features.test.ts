import { formatKotobaAteProblemFeatures } from "@/games/kotoba-ate/ui/problem-features";

describe("formatKotobaAteProblemFeatures", () => {
  test("最初の言葉に続けて、その言葉の入っている文字の数と、そのうち場所も合う文字の数を示すこと", () => {
    const features = formatKotobaAteProblemFeatures({
      opener: "げんかん",
      includedKanaCount: 2,
      exactKanaCount: 1,
    });

    expect(features).toEqual([
      { label: "最初の言葉", value: "げんかん" },
      { label: "入っている文字", value: "2個" },
      { label: "うち場所も合う文字", value: "1個" },
    ]);
  });
});
