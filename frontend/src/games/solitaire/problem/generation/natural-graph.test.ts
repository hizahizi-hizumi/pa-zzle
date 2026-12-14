import { analyzeNaturalPlay } from "@/games/solitaire/problem/generation/natural-graph";
import reference from "@/games/solitaire/problem/generation/research-reference.json";

// 期待値は導入調査の調査コード solitaire_difficulty.py（版7）が書き出した値（research-reference.json の about）。
// 調査コードの全部の配り方との一致は analyzeSolitaireDifficulty のテストで確かめる。

describe("analyzeNaturalPlay", () => {
  // 段1・変種依存・段3の代表を選ぶ。網の構築は重いため使い回す。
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
