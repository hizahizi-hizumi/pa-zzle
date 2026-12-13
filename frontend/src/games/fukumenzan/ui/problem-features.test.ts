import { formatFukumenzanProblemFeatures } from "@/games/fukumenzan/ui/problem-features";

describe("formatFukumenzanProblemFeatures", () => {
  test("文字の種類と、縦に同じ文字がある桁の数を示すこと", () => {
    const features = formatFukumenzanProblemFeatures({
      letterCount: 7,
      sameLetterColumnCount: 3,
    });

    expect(features).toEqual([
      { label: "文字", value: "7種類" },
      { label: "縦に同じ文字がある桁", value: "3か所" },
    ]);
  });
});
