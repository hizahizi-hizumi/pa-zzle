import { formatWadoKaichinProblemFeatures } from "@/games/wado-kaichin/ui/problem-features";

describe("formatWadoKaichinProblemFeatures", () => {
  test("10画以上の漢字の数を示すこと", () => {
    const features = formatWadoKaichinProblemFeatures({
      manyStrokeKanjiCount: 0,
    });

    expect(features).toEqual([{ label: "10画以上の漢字", value: "0個" }]);
  });
});
