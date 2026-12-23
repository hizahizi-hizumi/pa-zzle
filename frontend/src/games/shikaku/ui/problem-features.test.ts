import { formatShikakuProblemFeatures } from "@/games/shikaku/ui/problem-features";

describe("formatShikakuProblemFeatures", () => {
  const cases = [
    [
      "正方形",
      { rows: 10, columns: 10, clueCount: 14, clueKindCount: 5 },
      "10×10",
    ],
    [
      "縦長",
      { rows: 12, columns: 10, clueCount: 14, clueKindCount: 5 },
      "12行×10列",
    ],
  ] as const;

  test.each(cases)(
    "%s の盤面の大きさと、数字の個数・種類を示すこと",
    (_, features, boardSize) => {
      const result = formatShikakuProblemFeatures(features);

      expect(result).toEqual([
        { label: "盤面", value: boardSize },
        { label: "数字", value: "14個" },
        { label: "数字の種類", value: "5種類" },
      ]);
    },
  );
});
