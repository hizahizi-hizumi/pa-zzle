import { formatMake24ProblemFeatures } from "@/games/make-24/ui/problem-features";

describe("formatMake24ProblemFeatures", () => {
  test("2けたの数と奇数の個数を示すこと", () => {
    const features = formatMake24ProblemFeatures({
      twoDigitNumberCount: 0,
      oddNumberCount: 3,
    });

    expect(features).toEqual([
      { label: "2けたの数", value: "0個" },
      { label: "奇数", value: "3個" },
    ]);
  });
});
