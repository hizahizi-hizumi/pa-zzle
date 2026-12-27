import { assessPearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import {
  analyzePearlLoopDifficulty,
  type PearlLoopDifficultyAnalysis,
} from "@/games/pearl-loop/problem/difficulty-analysis";
import type { ReadingStall } from "@/games/pearl-loop/problem/generation/human-solver";
import researchCases from "@/games/pearl-loop/problem/generation/research-difficulty-cases.json";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";

const researchReadingNames = {
  loop: "R",
  pair: "M",
  chain: "N",
  pocket: "C",
  side: "K",
  "white-diagonal": "D",
  region: "P",
  lookahead: "G",
} as const satisfies Record<ReadingStall["reading"], string>;

/** 調査コードは、調べる深さの上限までに解けないことを 99 で表す。 */
function toResearchDepth(depth: number): number {
  return Number.isFinite(depth) ? depth : 99;
}

function toResearchFeatures(analysis: PearlLoopDifficultyAnalysis) {
  if (analysis.status !== "analyzed") {
    return { status: analysis.status };
  }
  const { scale, reading, stalls } = analysis;
  return {
    status: analysis.status,
    pearls: scale.pearlCount,
    black: scale.blackPearlCount,
    length: scale.threadCount,
    density: scale.pearlDensity,
    first: reading.entryRatio,
    entry: reading.openingPearlRatio,
    r_B: reading.basicRemainder,
    r_R: reading.loopRemainder,
    r_M: reading.pairRemainder,
    r_RM: reading.noviceRemainder,
    r_RCKDP: reading.expertWithoutPairRemainder,
    r_RMNCKDP: reading.expertRemainder,
    d0: toResearchDepth(reading.loopOnlyDepth),
    d: toResearchDepth(reading.noviceDepth),
    dx: reading.expertDepth,
    dq: toResearchDepth(reading.loopBlindDepth),
    dr: toResearchDepth(reading.headDepth),
    Tr: toResearchDepth(reading.headStageCount),
    T: toResearchDepth(reading.stageCount),
    load: reading.heldEdgeCount,
    narrow: reading.usefulGuessRatio,
    luck: reading.luckyGuessRatio,
    rounds: reading.roundCount,
    log: stalls.map(({ reading: name, depth }) => [
      researchReadingNames[name],
      depth,
    ]),
  };
}

describe("analyzePearlLoopDifficulty", () => {
  const analyzedCases = researchCases.cases.flatMap(
    ({ seed, rows, f, level }) =>
      rows && f ? [{ seed, rows, f, level: level ?? null }] : [],
  );

  test.each(analyzedCases)(
    "調査コードと同じ特徴・手詰まりの記録・レベルになること（候補番号 $seed）",
    ({ rows, f, level }) => {
      const analysis = analyzePearlLoopDifficulty({
        board: parsePearlLoopBoard(rows),
      });
      const assessment = assessPearlLoopDifficulty(analysis);

      expect(f).toMatchObject(toResearchFeatures(analysis));
      expect(
        assessment.status === "classified"
          ? Number(assessment.difficulty)
          : null,
      ).toBe(level);
    },
  );

  test.each([
    ["答えの無い", ["BB.", "...", "..."]],
    ["答えが2つ以上ある", ["....", ".W..", "....", "...."]],
  ])("%s盤面を、成立しないとみなすこと", (_, rows) => {
    const analysis = analyzePearlLoopDifficulty({
      board: parsePearlLoopBoard(rows),
    });

    expect(analysis).toEqual({ status: "invalid" });
  });
});
