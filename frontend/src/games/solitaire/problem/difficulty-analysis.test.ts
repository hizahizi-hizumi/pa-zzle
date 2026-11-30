import {
  assessSolitaireDifficulty,
  type SolitaireDifficultyAssessment,
} from "@/games/solitaire/difficulty";
import {
  analyzeSolitaireDifficulty,
  analyzeSolitaireNaturalPlay,
  analyzeSolitaireTraps,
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
    (item) => [item.seed, toProblem(item), toAssessment(item)] as const,
  );

  test.each(cases)(
    "調査コードの deal(%s) を調査コードと同じに分類すること",
    (_, problem, expected) => {
      const assessment = assessSolitaireDifficulty(
        analyzeSolitaireDifficulty(problem),
      );

      expect(assessment).toEqual(expected);
    },
  );
});

describe("analyzeSolitaireNaturalPlay", () => {
  const cases = reference.cases.flatMap((item) =>
    item.natural === null
      ? []
      : [[item.seed, toProblem(item), item.natural] as const],
  );

  test.each(cases)(
    "調査コードの deal(%s) の4変種の段 T と網の節点の数が調査コードと同じであること",
    (_, problem, expected) => {
      const natural = analyzeSolitaireNaturalPlay(problem);

      expect({
        tiers: natural.tiers,
        graphNodes: natural.graph.nodes.size,
      }).toEqual(expected);
    },
  );
});

describe("analyzeSolitaireTraps", () => {
  const cases = reference.cases.flatMap((item) =>
    item.traps === null
      ? []
      : [[item.seed, toProblem(item), item.traps] as const],
  );

  test.each(cases)(
    "調査コードの deal(%s) の、読むモデルの問い合わせの量と G の幅が調査コードと同じであること",
    (_, problem, expected) => {
      const natural = analyzeSolitaireNaturalPlay(problem);
      const traps = analyzeSolitaireTraps(natural);

      expect({
        safeTier: natural.safeTier,
        oracle: traps.oracle,
        all: traps.all,
        safe: traps.safe,
      }).toEqual(expected);
    },
  );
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
