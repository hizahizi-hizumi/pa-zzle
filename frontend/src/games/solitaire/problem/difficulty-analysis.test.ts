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

describe("assessSolitaireDifficulty", () => {
  const cases = reference.cases.map(
    (item) =>
      [
        item.seed,
        analyzeSolitaireDifficulty(toProblem(item)),
        toAssessment(item),
      ] as const,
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
