import { formatPegSolitaireProblemFeatures } from "@/games/peg-solitaire/ui/problem-features";

describe("formatPegSolitaireProblemFeatures", () => {
  test("始めのペグの数と、ペグのかたまりの数を示すこと", () => {
    const features = formatPegSolitaireProblemFeatures({
      pegCount: 9,
      clusterCount: 3,
    });

    expect(features).toEqual([
      { label: "ペグ", value: "9個" },
      { label: "ペグのかたまり", value: "3か所" },
    ]);
  });
});
