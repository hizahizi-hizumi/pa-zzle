import { formatLoopPuzzleProblemFeatures } from "@/games/loop-puzzle/ui/problem-features";

describe("formatLoopPuzzleProblemFeatures", () => {
  test("盤面の行と列の数と、3 の数を示すこと", () => {
    const features = formatLoopPuzzleProblemFeatures({
      columns: 5,
      rows: 6,
      threeCount: 4,
    });

    expect(features).toEqual([
      { label: "盤面", value: "6行×5列" },
      { label: "3 の数", value: "4個" },
    ]);
  });
});
