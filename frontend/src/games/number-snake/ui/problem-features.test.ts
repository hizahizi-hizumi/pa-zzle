import { formatNumberSnakeProblemFeatures } from "@/games/number-snake/ui/problem-features";

describe("formatNumberSnakeProblemFeatures", () => {
  test("盤面の大きさ・初期数字・いちばん長い抜けを示すこと", () => {
    const features = formatNumberSnakeProblemFeatures({
      size: 6,
      givenCount: 19,
      longestHiddenRunLength: 5,
    });

    expect(features).toEqual([
      { label: "盤面", value: "6×6" },
      { label: "初期数字", value: "19個" },
      { label: "いちばん長い抜け", value: "5個" },
    ]);
  });
});
