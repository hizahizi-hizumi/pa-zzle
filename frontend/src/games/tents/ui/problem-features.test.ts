import { formatTentsProblemFeatures } from "@/games/tents/ui/problem-features";

describe("formatTentsProblemFeatures", () => {
  test("盤面の大きさ・木の本数・まわりに木の無い木の本数を、見出しと値で返すこと", () => {
    const result = formatTentsProblemFeatures({
      size: 7,
      treeCount: 9,
      isolatedTreeCount: 4,
    });

    expect(result).toEqual([
      { label: "盤面", value: "7×7" },
      { label: "木", value: "9本" },
      { label: "まわりに木の無い木", value: "4本" },
    ]);
  });
});
