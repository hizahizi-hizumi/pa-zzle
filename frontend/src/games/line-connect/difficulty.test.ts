import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  assessLineConnectDifficulty,
  lineConnectLevelCombinations,
  listLineConnectGenerationConditions,
} from "@/games/line-connect/difficulty";
import {
  analyzeLineConnectDifficulty,
  type LineConnectDifficultyAnalysis,
  type LineConnectReadingFeatures,
} from "@/games/line-connect/problem/difficulty-analysis";
import researchCases from "@/games/line-connect/problem/generation/research-cases.json";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";

function createAnalysis(
  cellCount: number,
  reading: Partial<LineConnectReadingFeatures>,
): LineConnectDifficultyAnalysis {
  return {
    status: "analyzed",
    cellCount,
    lineCount: 6,
    lines: [],
    stalls: [],
    reading: {
      stallCount: 0,
      deadEndCount: 0,
      cutOffCount: 0,
      bottleneckCount: 0,
      chainCount: 0,
      readingDepth: 0,
      detourLineCount: 3,
      uniquenessAwareChainCount: 0,
      entryRatio: 0.2,
      ...reading,
    },
  };
}

function classify(analysis: LineConnectDifficultyAnalysis): string {
  const assessment = assessLineConnectDifficulty(analysis);
  return assessment.status === "classified"
    ? assessment.difficulty
    : assessment.status;
}

describe("assessLineConnectDifficulty", () => {
  test.each(researchCases.cases)(
    "調査と同じ分類になること（$source）",
    ({ rows, level }) => {
      const analysis = analyzeLineConnectDifficulty({
        board: parseLineConnectBoard(rows),
      });

      const classified = classify(analysis);

      expect(classified).toBe(level === "unlisted" ? "out-of-range" : level);
    },
  );

  const visible = { stallCount: 2, deadEndCount: 2, readingDepth: 1 };
  const bottleneck = {
    stallCount: 3,
    deadEndCount: 2,
    bottleneckCount: 1,
    readingDepth: 1,
  };
  const shortChain = {
    stallCount: 4,
    deadEndCount: 3,
    chainCount: 1,
    readingDepth: 2,
  };
  const longChain = {
    stallCount: 6,
    deadEndCount: 1,
    chainCount: 5,
    readingDepth: 3,
    uniquenessAwareChainCount: 4,
  };
  const boundaryCases = [
    ["手詰まりの無い盤面", 36, {}, "1"],
    ["終盤だけに読みの要る盤面", 36, { readingDepth: 1 }, "out-of-range"],
    ["遠回りが1本だけの盤面", 36, { detourLineCount: 1 }, "out-of-range"],
    ["すぐ見える手詰まりが2回の盤面", 42, visible, "2"],
    [
      "すぐ見える手詰まりが1回の盤面",
      42,
      { ...visible, stallCount: 1, deadEndCount: 1 },
      "out-of-range",
    ],
    ["くびれのある盤面", 42, bottleneck, "3"],
    ["短い連鎖が1回の盤面", 63, shortChain, "4"],
    [
      "短い連鎖が3回の盤面",
      63,
      { ...shortChain, deadEndCount: 1, chainCount: 3 },
      "4",
    ],
    [
      "連鎖が4回の盤面",
      63,
      { ...longChain, chainCount: 4, deadEndCount: 2 },
      "out-of-range",
    ],
    ["長い連鎖が5回の盤面", 63, longChain, "5"],
    [
      "答えは1通りの近道で連鎖が減る盤面",
      63,
      { ...longChain, uniquenessAwareChainCount: 3 },
      "out-of-range",
    ],
    [
      "連鎖が15回の盤面",
      80,
      { ...longChain, stallCount: 15, chainCount: 15 },
      "out-of-range",
    ],
    ["長い連鎖のある狭い盤面", 56, longChain, "out-of-range"],
  ] as const;

  test.each(boundaryCases)(
    "%sを分類すること",
    (_, cellCount, reading, expected) => {
      const classified = classify(createAnalysis(cellCount, reading));

      expect(classified).toBe(expected);
    },
  );

  const unratedCases = [
    ["評価できない問題", { status: "unsupported" }, "unsupported"],
    ["問題でない盤面", { status: "invalid", reason: "no-solution" }, "invalid"],
  ] as const;

  test.each(unratedCases)("%sの状態を保つこと", (_, analysis, expected) => {
    const assessment = assessLineConnectDifficulty(analysis);

    expect(assessment).toEqual({ status: expected });
  });
});

describe("listLineConnectGenerationConditions", () => {
  test.each(difficultyLevels.map(({ id }) => id))(
    "レベル %s の、分類に入る大きさの盤面を、2種類以上の線の本数で作ること",
    (difficulty) => {
      const conditions = listLineConnectGenerationConditions(difficulty);
      const lineCountsBySize = Map.groupBy(
        conditions,
        ({ width, height }) => width * height,
      );

      expect(
        [...lineCountsBySize.keys()].every((cellCount) =>
          isInNumericRange(
            cellCount,
            lineConnectLevelCombinations[difficulty].cellCount,
          ),
        ),
      ).toBe(true);
      expect(
        [...lineCountsBySize.values()].every(
          (sameSize) =>
            new Set(sameSize.map(({ lineCount }) => lineCount)).size >= 2,
        ),
      ).toBe(true);
    },
  );
});
