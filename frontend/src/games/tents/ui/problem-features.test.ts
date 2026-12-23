import { formatTentsProblemFeatures } from "@/games/tents/ui/problem-features";

describe("formatTentsProblemFeatures", () => {
  test("盤面の大きさと木の本数を、見出しと値で返すこと", () => {
    const result = formatTentsProblemFeatures({ size: 7, treeCount: 9 });

    expect(result).toEqual([
      { label: "盤面", value: "7×7" },
      { label: "木", value: "9本" },
    ]);
  });
});
