import {
  assessSolitaireDifficulty,
  getSolitaireTrapBand,
  type SolitaireDifficultyAssessment,
} from "@/games/solitaire/difficulty";
import type {
  SolitaireDifficultyAnalysis,
  SolitaireNaturalAnalysis,
  SolitaireNaturalTier,
  SolitaireTrapAnalysis,
} from "@/games/solitaire/problem/difficulty-analysis";
import type { SolitaireTrapDepths } from "@/games/solitaire/problem/generation/trap-analysis";

type Tiers = SolitaireNaturalAnalysis["tiers"];

function createNatural(
  tiers: Tiers,
  safeTier: SolitaireNaturalTier | null,
): SolitaireNaturalAnalysis {
  return {
    tiers,
    safeTier,
    graph: {
      root: { kind: "win", key: "win" },
      nodes: new Map(),
      complete: true,
    },
  };
}

/** 規則の1手の端と本当の選ぶ所の端が、どちらも [low, high] の幅の G。 */
function createDepths(
  fine: [low: number | null, high: number | null],
  choice: [low: number | null, high: number | null] = fine,
  possible = 1,
): SolitaireTrapDepths {
  return {
    fine: { sure: possible, possible, low: fine[0], high: fine[1] },
    choice: { sure: possible, possible, low: choice[0], high: choice[1] },
  };
}

function createTraps(
  all: SolitaireTrapDepths,
  safe: SolitaireTrapDepths | null = null,
): SolitaireTrapAnalysis {
  return {
    all,
    safe,
    labels: { nodes: new Map(), stuck: new Map() },
    oracle: { queries: 1, nodes: 1, unknown: 0 },
  };
}

function analyzed(
  tiers: Tiers,
  safeTier: SolitaireNaturalTier | null,
  traps: SolitaireTrapAnalysis | null,
): SolitaireDifficultyAnalysis {
  return { state: "analyzed", natural: createNatural(tiers, safeTier), traps };
}

const tier1: Tiers = { full: 1, noEmpty: 1, noPartial: 1, basic: 1 };
const tier2: Tiers = { full: 2, noEmpty: 3, noPartial: 2, basic: 3 };
const tier3: Tiers = { full: 3, noEmpty: 3, noPartial: 3, basic: 3 };

describe("getSolitaireTrapBand", () => {
  const cases = [
    [0, 1],
    [2, 1],
    [3, 2],
    [6, 2],
    [7, 3],
  ] as const;

  test.each(cases)("G が %s なら段 %s にすること", (depth, expected) => {
    const band = getSolitaireTrapBand(depth);

    expect(band).toBe(expected);
  });
});

describe("assessSolitaireDifficulty", () => {
  const cases: readonly (readonly [
    string,
    SolitaireDifficultyAnalysis,
    SolitaireDifficultyAssessment,
  ])[] = [
    [
      "解き筋が見つからない",
      { state: "invalid", natural: createNatural(tier2, 1) },
      { status: "invalid" },
    ],
    [
      "どれかの変種の網が大きすぎる",
      analyzed({ ...tier1, basic: null }, 1, null),
      { status: "unsupported", reason: "natural-graph-too-large" },
    ],
    [
      "段3 が変種で変わる",
      analyzed({ ...tier3, noEmpty: 2 }, 3, null),
      { status: "out-of-range", reason: "natural-depends-on-move-types" },
    ],
    [
      "4変種とも段1",
      analyzed(tier1, 1, null),
      { status: "classified", difficulty: "1" },
    ],
    [
      "段2 で G が 2",
      analyzed(tier2, 1, createTraps(createDepths([2, 2]))),
      { status: "classified", difficulty: "2" },
    ],
    [
      "段2 で G が 3〜6",
      analyzed(tier2, 1, createTraps(createDepths([3, 6]))),
      { status: "classified", difficulty: "3" },
    ],
    [
      "段3 で G が 3〜6",
      analyzed(tier3, 1, createTraps(createDepths([3, 6]))),
      { status: "classified", difficulty: "4" },
    ],
    [
      "段3 で G が 7",
      analyzed(tier3, 1, createTraps(createDepths([7, 7]))),
      { status: "classified", difficulty: "5" },
    ],
    [
      "段3 で G が 2",
      analyzed(tier3, 1, createTraps(createDepths([2, 2]))),
      { status: "out-of-range", reason: "unlisted-combination" },
    ],
    [
      "あり得る致命の手が無い",
      analyzed(
        tier2,
        1,
        createTraps(createDepths([null, null], [null, null], 0)),
      ),
      { status: "out-of-range", reason: "no-true-trap" },
    ],
    [
      "規則の1手の端の上限が、本当の選ぶ所の端の下限より低い段",
      analyzed(tier2, 1, createTraps(createDepths([1, 2], [3, 4]))),
      { status: "out-of-range", reason: "trap-depth-depends-on-grouping" },
    ],
    [
      "打ち切りで G の幅が境目をまたぐ",
      analyzed(tier2, 1, createTraps(createDepths([2, 4]))),
      { status: "unsupported", reason: "oracle-unresolved" },
    ],
    [
      "打ち切りで確かな致命の手が無い",
      analyzed(tier2, 1, createTraps(createDepths([null, 2]))),
      { status: "unsupported", reason: "oracle-unresolved" },
    ],
    [
      "安全な組札送りを先に打つ網でも同じ段で、そこでの G が同じ段",
      analyzed(
        tier2,
        2,
        createTraps(createDepths([4, 4]), createDepths([5, 6])),
      ),
      { status: "classified", difficulty: "3" },
    ],
    [
      "安全な組札送りを先に打つ網でも同じ段で、そこでの G が別の段",
      analyzed(
        tier2,
        2,
        createTraps(createDepths([4, 4]), createDepths([1, 1])),
      ),
      { status: "out-of-range", reason: "trap-depth-depends-on-play" },
    ],
    [
      "安全な組札送りを先に打つ網でも同じ段で、そこに罠が無い",
      analyzed(
        tier2,
        2,
        createTraps(
          createDepths([4, 4]),
          createDepths([null, null], [null, null], 0),
        ),
      ),
      { status: "out-of-range", reason: "trap-depth-depends-on-play" },
    ],
    [
      "安全な組札送りを先に打つ網でも同じ段で、そこでの G が打ち切りで決まらない",
      analyzed(
        tier2,
        2,
        createTraps(createDepths([4, 4]), createDepths([2, 4])),
      ),
      { status: "unsupported", reason: "oracle-unresolved" },
    ],
    [
      "安全な組札送りを先に打つ網では別の段",
      analyzed(tier2, 1, createTraps(createDepths([4, 4]), null)),
      { status: "classified", difficulty: "3" },
    ],
  ];

  test.each(cases)("%s問題を分類すること", (_, analysis, expected) => {
    const assessment = assessSolitaireDifficulty(analysis);

    expect(assessment).toEqual(expected);
  });

  describe("段2 で罠を調べていない分析の場合", () => {
    const analysis = analyzed(tier2, 1, null);

    test("分類せずに例外を投げること", () => {
      const act = () => assessSolitaireDifficulty(analysis);

      expect(act).toThrow();
    });
  });
});
