import { analyzeLightUpBoardRows } from "@/games/light-up/problem/difficulty-analysis";
import researchCases from "@/games/light-up/problem/generation/research-difficulty-cases.json";

describe("analyzeLightUpBoardRows", () => {
  test.each(researchCases.cases)(
    "調査と同じ規模と読みの量になること（$source）",
    ({ rows, features }) => {
      const analysis = analyzeLightUpBoardRows(rows);

      if (analysis.status !== "analyzed") {
        throw new Error(`分析できない: ${analysis.status}`);
      }
      expect({
        bulbCount: analysis.scale.bulbCount,
        unnumberedBlackShare: analysis.scale.unnumberedBlackShare,
        lookaheadStallCount: analysis.reading.lookaheadStallCount,
        chainStallCount: analysis.reading.chainStallCount,
        deepChainStallCount: analysis.reading.deepChainStallCount,
        deepestChainDepth: analysis.reading.deepestChainDepth,
        entryRatio: analysis.reading.entryRatio,
      }).toEqual({
        bulbCount: features.bulbCount,
        unnumberedBlackShare: expect.closeTo(features.unnumberedBlackShare, 12),
        lookaheadStallCount: features.lookaheadStallCount,
        chainStallCount: features.chainStallCount,
        deepChainStallCount: features.deepChainStallCount,
        deepestChainDepth: features.deepestChainDepth,
        entryRatio: expect.closeTo(features.entryRatio, 12),
      });
    },
  );

  const generatedCases = researchCases.cases.flatMap((researchCase) =>
    "clueCount" in researchCase.features ? [researchCase] : [],
  );

  test.each(generatedCases)(
    "調査と同じ数字の数と基本の読みの量になること（$source）",
    ({ rows, features }) => {
      const analysis = analyzeLightUpBoardRows(rows);

      if (analysis.status !== "analyzed") {
        throw new Error(`分析できない: ${analysis.status}`);
      }
      expect({
        clueCount: analysis.scale.clueCount,
        basicRoundCount: analysis.reading.basicRoundCount,
        clueBulbCount: analysis.reading.clueBulbCount,
        lightBulbCount: analysis.reading.lightBulbCount,
        lightBulbShare: analysis.reading.lightBulbShare,
        sharpStallCount: analysis.reading.sharpStallCount,
      }).toEqual({
        clueCount: features.clueCount,
        basicRoundCount: features.basicRoundCount,
        clueBulbCount: features.clueBulbCount,
        lightBulbCount: features.lightBulbCount,
        lightBulbShare: expect.closeTo(features.lightBulbShare ?? 0, 12),
        sharpStallCount: features.sharpStallCount,
      });
    },
  );

  const invalidCases = [
    ["答えが2つある盤面", ["..", ".."]],
    ["答えの無い盤面", ["1#", "#."]],
  ] as const;

  test.each(invalidCases)("%s を成り立たない盤面とすること", (_, rows) => {
    const analysis = analyzeLightUpBoardRows(rows);

    expect(analysis).toEqual({ status: "invalid" });
  });
});
