import { analyzeNaturalPlay } from "@/games/solitaire/problem/generation/natural-graph";
import reference from "@/games/solitaire/problem/generation/research-reference.json";


describe("analyzeNaturalPlay", () => {
  const representativeSeeds = new Set([3, 363, 53]);
  const cases = reference.cases.flatMap(({ seed, columns, stock, natural }) =>
    natural === null || !representativeSeeds.has(seed)
      ? []
      : [[seed, analyzeNaturalPlay({ columns, stock }), natural] as const],
  );

  test.each(cases)(
    "調査コードの deal(%s) の4変種の段 T と網の節点の数が調査コードと同じであること",
    (_, play, expected) => {
      const measured = {
        tiers: play.tiers,
        graphNodes: play.graph.nodes.size,
      };

      expect(measured).toEqual(expected);
    },
  );
});
