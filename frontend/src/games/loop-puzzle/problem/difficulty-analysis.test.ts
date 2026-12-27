import { analyzeLoopPuzzleBoard } from "@/games/loop-puzzle/problem/difficulty-analysis";
import type { LoopPuzzleStall } from "@/games/loop-puzzle/problem/generation/human-solver";
import researchCases from "@/games/loop-puzzle/problem/generation/research-difficulty-cases.json";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";

function formatStall({
  kind,
  depth,
  reach,
  decidedCount,
  refutationCount,
  undecidedCount,
}: LoopPuzzleStall): string {
  return [
    kind,
    depth,
    reach,
    decidedCount,
    refutationCount,
    undecidedCount,
  ].join(":");
}

describe("analyzeLoopPuzzleBoard", () => {
  test.each(researchCases.cases)(
    "調査と同じ規模・読みごとに残る線・要る深さ・手詰まりの記録になること（$source）",
    ({
      rows,
      scale: { columns, rows: rowCount, clueCount, lineCount },
      remainingLines,
      lookaheadDepths,
      entryRatio,
      combinedLookaheadCount,
      stalls,
      basicRoundCount,
    }) => {
      const analysis = analyzeLoopPuzzleBoard(parseLoopPuzzleBoard(rows));

      expect(analysis).toMatchObject({
        status: "analyzed",
        scale: { columns, rows: rowCount, clueCount, lineCount },
        reading: {
          remainingLines,
          lookaheadDepths: Object.fromEntries(
            Object.entries(lookaheadDepths).map(([skill, depth]) => [
              skill,
              depth ?? Number.POSITIVE_INFINITY,
            ]),
          ),
          entryRatio: expect.closeTo(entryRatio, 5),
          combinedLookaheadCount,
          basicRoundCount,
        },
      });
      expect(
        analysis.status === "analyzed" &&
          analysis.reading.stalls.map(formatStall),
      ).toEqual(stalls);
    },
  );

  test.each([
    ["答えが2つ以上ある", ["3.3", "...", "3.3"]],
    ["答えの無い", ["00", "00"]],
  ])("%s 盤面を成り立たない盤面とすること", (_, rows) => {
    const analysis = analyzeLoopPuzzleBoard(parseLoopPuzzleBoard(rows));

    expect(analysis).toEqual({ status: "invalid" });
  });
});
