import {
  _private,
  assessSkyscrapersDifficulty,
  type SkyscrapersDifficultyAssessment,
} from "@/games/skyscrapers/difficulty";
import {
  analyzeSkyscrapersReading,
  type SkyscrapersReadingFeatures,
} from "@/games/skyscrapers/problem/difficulty-analysis";
import reference from "@/games/skyscrapers/problem/generation/difficulty-reference.json";

const { classify } = _private;

function describeAssessment(assessment: SkyscrapersDifficultyAssessment) {
  return assessment.status === "classified"
    ? { level: assessment.difficulty, reason: "ok" }
    : { level: null, reason: assessment.reason };
}

/** 期待値の割合は小数3桁に丸めてある。1マス分の違い（0.02 以上）は見分ける。 */
function closeToRounded(ratio: number): number {
  return expect.closeTo(ratio, 2);
}

// 期待値は導入調査の調査コードが書き出した値（difficulty-reference.json の source）。
describe("assessSkyscrapersDifficulty", () => {
  const assessments = reference.cases.map(({ clues }) =>
    assessSkyscrapersDifficulty(Array.from(clues, Number)),
  );

  test("調査の200候補の全部で、レベルと外れた理由が一致すること", () => {
    const results = assessments.map(describeAssessment);

    expect(results).toEqual(
      reference.cases.map(({ level, reason }) => ({ level, reason })),
    );
  });

  test("調査の200候補の全部で、特徴が一致すること", () => {
    const features = assessments.map((assessment) =>
      assessment.status === "unsupported" ? null : assessment.features,
    );

    expect(features).toEqual(
      reference.cases.map(
        ({ features: expected }) =>
          expected && {
            ...expected,
            entryRatio: closeToRounded(expected.entryRatio),
            lastClueOpenRatio: closeToRounded(expected.lastClueOpenRatio),
            idleLineRatio: closeToRounded(expected.idleLineRatio),
          },
      ),
    );
  });
});

describe("classify", () => {
  const countings = ["both-sides", "one-side", "clued-only"] as const;

  test.each(countings)(
    "調査の200候補の全部で、数え方 %s のレベルが一致すること",
    (counting) => {
      const levels = reference.cases.map(
        ({ clues }) =>
          describeAssessment(
            classify(
              analyzeSkyscrapersReading(Array.from(clues, Number), counting),
            ),
          ).level,
      );

      expect(levels).toEqual(
        reference.cases.map(({ levelByCounting }) => levelByCounting[counting]),
      );
    },
  );

  const levelFeatures = {
    "1": createFeatures({ size: 4, weight: 2, memolessWeight: 2 }),
    "2": createFeatures({ size: 5, weight: 6 }),
    "3": createFeatures({ size: 6, weight: 12, heavyStallCount: 2 }),
    "4": createFeatures({
      size: 7,
      weight: 24,
      eliminationDepth: 2,
      heavyStallCount: 4,
    }),
    "5": createFeatures({
      size: 7,
      weight: 13,
      eliminationDepth: null,
      needsCrossCheck: true,
      heavyStallCount: 4,
      crossCheckCount: 6,
    }),
  };

  function createFeatures(
    overrides: Partial<SkyscrapersReadingFeatures>,
  ): SkyscrapersReadingFeatures {
    return {
      size: 5,
      weight: 4,
      memolessWeight: null,
      eliminationDepth: 1,
      needsCrossCheck: false,
      stallCount: 8,
      heavyStallCount: 0,
      crossCheckCount: 0,
      entryRatio: 0.2,
      lastClueOpenRatio: 0.4,
      idleLineRatio: 0.5,
      ...overrides,
    };
  }

  const boundaryCases = [
    ["覚えずに解ける", levelFeatures["1"], "1"],
    ["重さ6の持ち越し", levelFeatures["2"], "2"],
    ["重さ12で難所2回", levelFeatures["3"], "3"],
    ["重さ24で難所4回", levelFeatures["4"], "4"],
    ["突き合わせ6回", levelFeatures["5"], "5"],
    ["重さ25", { ...levelFeatures["4"], weight: 25 }, "too-hard"],
    [
      "突き合わせ7回",
      { ...levelFeatures["5"], crossCheckCount: 7 },
      "too-hard",
    ],
    [
      "突き合わせ1回",
      { ...levelFeatures["5"], crossCheckCount: 1 },
      "unlisted-combination",
    ],
    [
      "重さ24で難所3回",
      { ...levelFeatures["4"], heavyStallCount: 3 },
      "unlisted-combination",
    ],
    [
      "そのレベルに無い大きさ",
      { ...levelFeatures["3"], size: 7 },
      "unlisted-combination",
    ],
    [
      "覚えずに1手で解ける",
      { ...levelFeatures["1"], stallCount: 1 },
      "too-easy",
    ],
    ["入口の広い", { ...levelFeatures["1"], entryRatio: 0.51 }, "too-easy"],
    [
      "重複だけの終盤が長い",
      { ...levelFeatures["2"], lastClueOpenRatio: 0.41 },
      "long-tail",
    ],
  ] as const;

  test.each(boundaryCases)("%s 問題を分類すること", (_, features, expected) => {
    const { level, reason } = describeAssessment(
      classify({ status: "analyzed", features }),
    );

    expect(level ?? reason).toBe(expected);
  });
});
