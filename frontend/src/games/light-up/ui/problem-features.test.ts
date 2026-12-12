import { formatLightUpProblemFeatures } from "@/games/light-up/ui/problem-features";

describe("formatLightUpProblemFeatures", () => {
  test("数字のある黒いマスの数と盤面の大きさを示すこと", () => {
    const features = formatLightUpProblemFeatures({ size: 6, clueCount: 7 });

    expect(features).toEqual([
      { label: "数字", value: "7個" },
      { label: "盤面", value: "6×6" },
    ]);
  });
});
