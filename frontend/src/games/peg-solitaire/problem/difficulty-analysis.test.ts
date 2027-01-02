import { assessPegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import { analyzePegSolitaireDifficulty } from "@/games/peg-solitaire/problem/difficulty-analysis";
import reference from "@/games/peg-solitaire/problem/generation/difficulty-reference.json";
import { recountPegSolitaireFeatures } from "@/games/peg-solitaire/problem/generation/feature-recount";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";

// difficulty-reference.json は、docs/パズル/導入調査/ペグソリティア/調査コード/peg_solitaire_difficulty.expected.json の全105問から、
// レベル（どれにも当たらなければ null）、始めの並び、特徴の順に並べたもの。

/** レベルと、`listFeatureValues` と同じ順の特徴。 */
type ReferenceRow = [
  difficulty: number | null,
  encodedPegs: string,
  ...features: number[],
];

const problems = (reference as ReferenceRow[]).map(
  ([difficulty, encodedPegs, ...features]) => ({
    difficulty,
    problem: {
      board: pegSolitaireCrossBoard,
      initialPegs: decodePegSolitairePegs(encodedPegs),
    },
    features,
  }),
);

function roundRatio(ratio: number): number {
  return Number(ratio.toFixed(12));
}

function listFeatureValues(
  features: ReturnType<typeof recountPegSolitaireFeatures>,
): number[] | null {
  return (
    features && [
      features.readingDepth,
      features.shallowestOtherReadingDepth,
      features.gatherReadingDepth,
      features.heaviestReadPositionCount,
      features.trapCount,
      features.readPositionCount,
      features.openingJumpCount,
      features.losingOpeningJumpCount,
      roundRatio(features.randomClearRatio),
    ]
  );
}

describe("analyzePegSolitaireDifficulty", () => {
  test("調査で測った105問の特徴と一致すること", () => {
    const values = problems.map(({ problem }) => {
      const analysis = analyzePegSolitaireDifficulty(problem);
      return analysis.status === "analyzed"
        ? listFeatureValues(analysis.features)
        : analysis.status;
    });

    expect(values).toEqual(problems.map(({ features }) => features));
  });

  test("調査で分けた105問のレベルと、どのレベルにも当たらないことが一致すること", () => {
    const levels = problems.map(({ problem }) => {
      const assessment = assessPegSolitaireDifficulty(
        analyzePegSolitaireDifficulty(problem),
      );
      return assessment.status === "classified"
        ? Number(assessment.difficulty)
        : null;
    });

    expect(levels).toEqual(problems.map(({ difficulty }) => difficulty));
  });

  const invalidCases = [
    ["離れた2つのペグだけの", "#../.../......./......./......./.../..#"],
    ["始めからペグが1つの", ".../.../......./...#.../......./.../..."],
  ] as const;

  test.each(invalidCases)(
    "%s並びを、問題として成り立たないと返すこと",
    (_, encodedPegs) => {
      const { status } = analyzePegSolitaireDifficulty({
        initialPegs: decodePegSolitairePegs(encodedPegs),
      });

      expect(status).toBe("invalid");
    },
  );
});

describe("recountPegSolitaireFeatures", () => {
  // 数え直しは遅いので、どのレベルも入るよう3問おきに確かめる。
  const sampledProblems = problems.filter((_, index) => index % 3 === 0);

  test("別の手順で数えても、調査で測った特徴と一致すること", () => {
    const values = sampledProblems.map(({ problem }) =>
      listFeatureValues(recountPegSolitaireFeatures(problem)),
    );

    expect(values).toEqual(sampledProblems.map(({ features }) => features));
  });
});
