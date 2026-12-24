import { formatPearlLoopProblemFeatures } from "@/games/pearl-loop/ui/problem-features";

describe("formatPearlLoopProblemFeatures", () => {
  test("盤面の行と列の数と、黒い真珠の数を示すこと", () => {
    const features = formatPearlLoopProblemFeatures({
      columns: 6,
      rows: 8,
      blackPearlCount: 3,
    });

    expect(features).toEqual([
      { label: "盤面", value: "8行×6列" },
      { label: "黒い真珠", value: "3個" },
    ]);
  });
});
