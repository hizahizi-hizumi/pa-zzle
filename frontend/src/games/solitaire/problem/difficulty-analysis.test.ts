import {
  assessSolitaireDifficulty,
  type SolitaireDifficultyAssessment,
} from "@/games/solitaire/difficulty";
import {
  analyzeSolitaireDifficulty,
  analyzeSolitaireTraps,
  needsSolitaireTrapAnalysis,
  type SolitaireDifficultyAnalysis,
  type SolitaireNaturalAnalysis,
  type SolitaireTrapAnalysis,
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

const analyzedCases = reference.cases.map((item) => {
  const analysis = analyzeSolitaireDifficulty(toProblem(item));
  return { item, analysis, traps: findReferencedTraps(item, analysis) };
});

/** 分析が罠を調べない配り方（deal(148)）も調査コードは値を持つので、その配り方だけ罠を別に求める。 */
function findReferencedTraps(
  item: ReferenceCase,
  analysis: SolitaireDifficultyAnalysis,
): SolitaireTrapAnalysis | null {
  if (item.traps === null) {
    return null;
  }
  if (analysis.state === "analyzed" && analysis.traps !== null) {
    return analysis.traps;
  }
  return analyzeSolitaireTraps(analysis.natural);
}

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

describe("analyzeSolitaireDifficulty", () => {
  describe("調査コードが段 T を求めた配り方の場合", () => {
    const cases = analyzedCases.flatMap(({ item, analysis }) =>
      item.natural === null
        ? []
        : [[item.seed, analysis.natural, item.natural] as const],
    );

    test.each(cases)(
      "deal(%s) の4変種の段 T と網の節点の数が調査コードと同じであること",
      (_, natural, expected) => {
        const measured = {
          tiers: natural.tiers,
          graphNodes: natural.graph.nodes.size,
        };

        expect(measured).toEqual(expected);
      },
    );
  });
});

describe("analyzeSolitaireTraps", () => {
  describe("調査コードが罠を調べた配り方の場合", () => {
    const cases = analyzedCases.flatMap(({ item, analysis, traps }) =>
      item.traps === null || traps === null
        ? []
        : [[item.seed, analysis.natural, traps, item.traps] as const],
    );

    test.each(cases)(
      "deal(%s) の、読むモデルの問い合わせの量と G の幅が調査コードと同じであること",
      (_, natural, traps, expected) => {
        const measured = {
          safeTier: natural.safeTier,
          oracle: traps.oracle,
          all: traps.all,
          safe: traps.safe,
        };

        expect(measured).toEqual(expected);
      },
    );
  });
});

describe("needsSolitaireTrapAnalysis", () => {
  const createNatural = (
    tiers: SolitaireNaturalAnalysis["tiers"],
  ): SolitaireNaturalAnalysis => ({
    tiers,
    safeTier: tiers.full,
    graph: {
      root: { kind: "win", key: "win" },
      nodes: new Map(),
      complete: true,
    },
  });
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
