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

// 期待値は導入調査の調査コードが書き出した値（difficulty-reference.json の source）で、形の読みを使わない読み方のもの。
describe("analyzeSkyscrapersReading", () => {
  test("調査の200候補の全部で、特徴が一致すること", () => {
    const features = reference.cases.map(({ clues }) => {
      const analysis = analyzeSkyscrapersReading(
        Array.from(clues, Number),
        "both-sides",
      );
      return analysis.status === "analyzed" ? analysis.features : null;
    });

    expect(features).toEqual(
      reference.cases.map(
        ({ features: expected }) =>
          expected && {
            ...expected,
            patternStallCount: 0,
            entryRatio: closeToRounded(expected.entryRatio),
            lastClueOpenRatio: closeToRounded(expected.lastClueOpenRatio),
            idleLineRatio: closeToRounded(expected.idleLineRatio),
          },
      ),
    );
  });
});

describe("assessSkyscrapersDifficulty", () => {
  const cases = [
    [
      "どの読み方でもレベル 2 で解ける問題を、レベル 2 にすること",
      "30231003303020200430",
      "2",
    ],
    [
      "並びを数え上げるとレベル 4 でも、形の読みではレベル 2 で解ける問題を外すこと",
      "200220344330042033400003",
      "reading-dependent",
    ],
  ] as const;

  test.each(cases)("%s", (_, clues, expected) => {
    const { level, reason } = describeAssessment(
      assessSkyscrapersDifficulty(Array.from(clues, Number)),
    );

    expect(level ?? reason).toBe(expected);
  });
});

describe("classify", () => {
  const styles = ["both-sides", "one-side", "clued-only"] as const;

  /** 調査の後に足した下限（レベル 2 の手詰まり、レベル 5 の難所）に当たる問題は、どのレベルにもならない。 */
  function isBelowAddedMinimum({
    needsCrossCheck,
    stallCount,
    heavyStallCount,
  }: SkyscrapersReadingFeatures): boolean {
    return needsCrossCheck ? heavyStallCount < 5 : stallCount < 4;
  }

  test.each(styles)(
    "調査の200候補の全部で、読み方 %s のレベルが、足した下限に当たるもののほかは一致すること",
    (style) => {
      const analyses = reference.cases.map(({ clues }) =>
        analyzeSkyscrapersReading(Array.from(clues, Number), style),
      );

      const levels = analyses.map(
        (analysis) => describeAssessment(classify(analysis)).level,
      );

      expect(levels).toEqual(
        reference.cases.map(({ levelByCounting }, index) => {
          const level = levelByCounting[style];
          const analysis = analyses[index]!;
          return (level === "2" || level === "5") &&
            analysis.status === "analyzed" &&
            isBelowAddedMinimum(analysis.features)
            ? null
            : level;
        }),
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
      heavyStallCount: 5,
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
      patternStallCount: 0,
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
      "突き合わせが要り難所4回",
      { ...levelFeatures["5"], heavyStallCount: 4 },
      "unlisted-combination",
    ],
    [
      "持ち越しが要り手詰まり3回",
      { ...levelFeatures["2"], stallCount: 3 },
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
