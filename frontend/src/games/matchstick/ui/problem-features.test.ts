import { formatMatchstickProblemFeatures } from "@/games/matchstick/ui/problem-features";

describe("formatMatchstickProblemFeatures", () => {
  test("引き算の数と、同じ数字の個数を示すこと", () => {
    const features = formatMatchstickProblemFeatures({
      subtractionCount: 1,
      repeatedDigitCount: 3,
    });

    expect(features).toEqual([
      { label: "引き算", value: "1か所" },
      { label: "同じ数字", value: "3個" },
    ]);
  });
});
