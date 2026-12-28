import { formatLightsOffProblemFeatures } from "@/games/lights-off/ui/problem-features";

describe("formatLightsOffProblemFeatures", () => {
  test("盤面の大きさと明かりの数を示すこと", () => {
    const features = formatLightsOffProblemFeatures({
      size: 6,
      lightCount: 11,
    });

    expect(features).toEqual([
      { label: "盤面", value: "6×6" },
      { label: "明かり", value: "11個" },
    ]);
  });
});
