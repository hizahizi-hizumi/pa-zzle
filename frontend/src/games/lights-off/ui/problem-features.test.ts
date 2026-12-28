import { formatLightsOffProblemFeatures } from "@/games/lights-off/ui/problem-features";

describe("formatLightsOffProblemFeatures", () => {
  test("盤面の大きさ・明かり・孤立した明かり・穴の数を示すこと", () => {
    const features = formatLightsOffProblemFeatures({
      size: 6,
      lightCount: 11,
      isolatedLightCount: 0,
      holeCount: 4,
    });

    expect(features).toEqual([
      { label: "盤面", value: "6×6" },
      { label: "明かり", value: "11個" },
      { label: "孤立した明かり", value: "0個" },
      { label: "穴", value: "4マス" },
    ]);
  });

  test("穴の無い盤では、穴を示さないこと", () => {
    const labels = formatLightsOffProblemFeatures({
      size: 5,
      lightCount: 8,
      isolatedLightCount: 1,
      holeCount: 0,
    }).map(({ label }) => label);

    expect(labels).toEqual(["盤面", "明かり", "孤立した明かり"]);
  });
});
