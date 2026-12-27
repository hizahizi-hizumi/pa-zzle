import { formatSkyscrapersProblemFeatures } from "@/games/skyscrapers/ui/problem-features";

describe("formatSkyscrapersProblemFeatures", () => {
  test("盤面の大きさと、外の数字の数と、「1」の数字の数を示すこと", () => {
    const features = formatSkyscrapersProblemFeatures({
      size: 6,
      clueCount: 10,
      oneClueCount: 0,
    });

    expect(features).toEqual([
      { label: "盤面", value: "6×6" },
      { label: "外の数字", value: "10個" },
      { label: "「1」の数字", value: "0個" },
    ]);
  });
});
