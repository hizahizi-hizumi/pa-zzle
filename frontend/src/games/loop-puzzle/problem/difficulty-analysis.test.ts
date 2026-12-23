import { analyzeLoopPuzzleBoard } from "@/games/loop-puzzle/problem/difficulty-analysis";
import researchCases from "@/games/loop-puzzle/problem/generation/research-difficulty-cases.json";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";

describe("analyzeLoopPuzzleBoard", () => {
  test.each(researchCases.cases)(
    "調査と同じ規模・読みごとに残る線・要る深さになること（$source）",
    ({
      rows,
      scale,
      remainingLines,
      lookaheadDepths,
      entryRatio,
      combinedLookaheadCount,
    }) => {
      const analysis = analyzeLoopPuzzleBoard(parseLoopPuzzleBoard(rows));

      expect(analysis).toMatchObject({
        status: "analyzed",
        scale,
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
        },
      });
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
