import { formatMagicSquareProblemFeatures } from "@/games/magic-square/ui/problem-features";

describe("formatMagicSquareProblemFeatures", () => {
  test("盤面の大きさ・最初から置いてある数の個数・空きだけの列の本数を書くこと", () => {
    const features = formatMagicSquareProblemFeatures({
      size: 5,
      givenCount: 11,
      emptyLineCount: 2,
    });

    expect(features).toEqual([
      { label: "盤面", value: "5×5" },
      { label: "最初の数", value: "11個" },
      { label: "空きだけの列", value: "2本" },
    ]);
  });

  test("空きだけの列が無い問題には、空きだけの列を書かないこと", () => {
    const features = formatMagicSquareProblemFeatures({
      size: 6,
      givenCount: 18,
      emptyLineCount: 0,
    });

    expect(features).toEqual([
      { label: "盤面", value: "6×6" },
      { label: "最初の数", value: "18個" },
    ]);
  });
});
