import { formatFleetPuzzleProblemFeatures } from "@/games/fleet-puzzle/ui/problem-features";

describe("formatFleetPuzzleProblemFeatures", () => {
  test("盤面の大きさを示すこと", () => {
    const features = formatFleetPuzzleProblemFeatures({ size: 6 });

    expect(features).toEqual([{ label: "盤面", value: "6×6" }]);
  });
});
