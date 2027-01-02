import { formatPipePuzzleProblemFeatures } from "@/games/pipe-puzzle/ui/problem-features";

describe("formatPipePuzzleProblemFeatures", () => {
  test("盤面の大きさ・まっすぐの数・四隅の行き止まりの数を示すこと", () => {
    const features = formatPipePuzzleProblemFeatures({
      rows: 9,
      columns: 7,
      straightCount: 8,
      cornerEndCount: 3,
    });

    expect(features).toEqual([
      { label: "盤面", value: "9行×7列" },
      { label: "まっすぐ", value: "8本" },
      { label: "四隅の行き止まり", value: "3本" },
    ]);
  });
});
