import { formatNurikabeProblemFeatures } from "@/games/nurikabe/ui/problem-features";

describe("formatNurikabeProblemFeatures", () => {
  test("盤面の大きさを示すこと", () => {
    const features = formatNurikabeProblemFeatures({ width: 10, height: 10 });

    expect(features).toEqual([{ label: "盤面", value: "10×10" }]);
  });
});
