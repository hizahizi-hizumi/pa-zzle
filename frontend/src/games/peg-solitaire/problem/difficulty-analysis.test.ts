import { analyzePegSolitaireDifficulty } from "@/games/peg-solitaire/problem/difficulty-analysis";
import reference from "@/games/peg-solitaire/problem/generation/difficulty-reference.json";
import { recountPegSolitaireFeatures } from "@/games/peg-solitaire/problem/generation/feature-recount";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";

// difficulty-reference.json は、docs/パズル/導入調査/ペグソリティア/調査コード/peg_solitaire_difficulty.expected.json の全105問から、
// 調査のときのレベル（どれにも当たらなければ null）、始めの並び、特徴の順に並べたもの。最後の3つは、調査に無い量で、ゲームのコードを
// 使わない別のスクリプトで数えた。見方 `nearest` と `movers` の読みの深さ（99 は、上限まで読んでも必ずは解けないこと）と、読みの浅い人が
// 1つにできる割合。

type ReferenceRow = [
  researchedDifficulty: number | null,
  encodedPegs: string,
  ...features: number[],
];

/** `features` は、`listFeatureValues` と同じ順。 */
const problems = (reference as ReferenceRow[]).map(
  ([, encodedPegs, ...numbers]) => {
    const [readingDepth, shallowestOtherReadingDepth, ...features] =
      numbers.slice(0, -3);
    const [nearestReadingDepth, moversReadingDepth, shallowReaderClearRatio] =
      numbers.slice(-3);
    return {
      problem: {
        board: pegSolitaireCrossBoard,
        initialPegs: decodePegSolitairePegs(encodedPegs),
      },
      features: [
        readingDepth,
        Math.min(
          shallowestOtherReadingDepth!,
          nearestReadingDepth!,
          moversReadingDepth!,
        ),
        ...features,
        shallowReaderClearRatio,
      ],
    };
  },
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
      roundRatio(features.shallowReaderClearRatio),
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
