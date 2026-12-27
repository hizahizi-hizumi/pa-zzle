import { formatNurikabeProblemFeatures } from "@/games/nurikabe/ui/problem-features";

describe("formatNurikabeProblemFeatures", () => {
  test("盤面の大きさと最大の庭のマスの数を示すこと", () => {
    const features = formatNurikabeProblemFeatures({
      width: 10,
      height: 10,
      maximumClue: 7,
    });

    expect(features).toEqual([
      { label: "盤面", value: "10×10" },
      { label: "最大の庭", value: "7マス" },
    ]);
  });
});
