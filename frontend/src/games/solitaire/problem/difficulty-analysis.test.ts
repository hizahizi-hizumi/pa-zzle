import {
  assessSolitaireDifficulty,
  type SolitaireDifficultyAssessment,
} from "@/games/solitaire/difficulty";
import {
  analyzeSolitaireDifficulty,
  needsSolitaireTrapAnalysis,
  type SolitaireNaturalAnalysis,
} from "@/games/solitaire/problem/difficulty-analysis";
import reference from "@/games/solitaire/problem/generation/research-reference.json";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";

// 期待値は導入調査の調査コード solitaire_difficulty.py（版7）が書き出した値（research-reference.json の about）。

type ReferenceCase = (typeof reference.cases)[number];

function toProblem({ columns, stock }: SolitaireProblem): SolitaireProblem {
  return { columns, stock };
}

function toAssessment({
  assessment,
}: ReferenceCase): SolitaireDifficultyAssessment {
  switch (assessment.state) {
    case "classified":
      return {
        status: "classified",
        difficulty: String(assessment.value),
      } as SolitaireDifficultyAssessment;
    case "invalid":
      return { status: "invalid" };
    default:
      return {
        status: assessment.state,
        reason: assessment.value,
      } as SolitaireDifficultyAssessment;
  }
}

// 網と罠の分析は重いので、調査コードの配り方ごとに1回だけ求めて、どの量の一致にも使う。
const analyzedCases = reference.cases.map((item) => ({
  item,
  analysis: analyzeSolitaireDifficulty(toProblem(item)),
}));

describe("analyzeSolitaireDifficulty", () => {
  const naturalCases = analyzedCases.flatMap(({ item, analysis }) =>
    item.natural === null ? [] : [[item.seed, analysis, item.natural] as const],
  );
  // 調査コードは、段 T が変種で変わる配り方（分類が natural-depends-on-move-types）でも罠を調べて書き出している。
  // 本番はその配り方を段 T だけで提供範囲外に決め、罠を調べないので、罠の量は比べずに null を期待する。
  const trapCases = analyzedCases.flatMap(({ item, analysis }) =>
    item.traps === null
      ? []
      : [
          [
            item.seed,
            analysis,
            item.assessment.value === "natural-depends-on-move-types"
              ? null
              : item.traps,
          ] as const,
        ],
  );

  test.each(naturalCases)(
    "調査コードの deal(%s) の4変種の段 T と網の節点の数が調査コードと同じであること",
    (_, analysis, expected) => {
      const measured = {
        tiers: analysis.natural.tiers,
        graphNodes: analysis.natural.graphNodeCount,
      };

      expect(measured).toEqual(expected);
    },
  );

  test.each(trapCases)(
    "調査コードの deal(%s) の、安全な組札送りの網の段・読むモデルの問い合わせの量・G の幅が調査コードと同じであること",
    (_, analysis, expected) => {
      const traps = analysis.status === "analyzed" ? analysis.traps : null;
      const measured = traps && {
        safeTier: analysis.natural.safeTier,
        oracle: traps.oracle,
        all: traps.all,
        safe: traps.safe,
      };

      expect(measured).toEqual(expected);
    },
  );
});

describe("assessSolitaireDifficulty", () => {
  const cases = analyzedCases.map(
    ({ item, analysis }) => [item.seed, analysis, toAssessment(item)] as const,
  );

  test.each(cases)(
    "調査コードの deal(%s) を調査コードと同じに分類すること",
    (_, analysis, expected) => {
      const assessment = assessSolitaireDifficulty(analysis);

      expect(assessment).toEqual(expected);
    },
  );
});

function createNatural(
  tiers: SolitaireNaturalAnalysis["tiers"],
): SolitaireNaturalAnalysis {
  return { tiers, safeTier: tiers.full, graphNodeCount: 0 };
}

describe("needsSolitaireTrapAnalysis", () => {
  const cases = [
    [
      "変種のどれかの網が大きすぎる",
      createNatural({ full: 2, noEmpty: 3, noPartial: null, basic: 3 }),
      false,
    ],
    [
      "段3 が変種で変わる",
      createNatural({ full: 3, noEmpty: 3, noPartial: 2, basic: 3 }),
      false,
    ],
    [
      "段2",
      createNatural({ full: 2, noEmpty: 3, noPartial: 2, basic: 3 }),
      true,
    ],
  ] as const;

  test.each(cases)(
    "%s配り方について、罠を調べるかを返すこと",
    (_, natural, expected) => {
      const needed = needsSolitaireTrapAnalysis(natural);

      expect(needed).toBe(expected);
    },
  );
});
