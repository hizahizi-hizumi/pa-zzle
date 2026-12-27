import { formatKotobaAteProblemFeatures } from "@/games/kotoba-ate/ui/problem-features";

describe("formatKotobaAteProblemFeatures", () => {
  test("始めから開いている文字とその場所を示すこと", () => {
    const features = formatKotobaAteProblemFeatures({
      openedIndex: 2,
      openedKana: "き",
    });

    expect(features).toEqual([
      { label: "開いている文字", value: "3文字目の「き」" },
    ]);
  });
});
