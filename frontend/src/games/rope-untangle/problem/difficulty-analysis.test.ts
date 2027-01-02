import {
  analyzeRopeUntangleDifficulty,
  type RopeUntangleDifficultyAnalysis,
} from "@/games/rope-untangle/problem/difficulty-analysis";
import researchCases from "@/games/rope-untangle/problem/generation/research-difficulty-cases.json";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

function analyze(text: string): RopeUntangleDifficultyAnalysis {
  const { board, ropes } = parseRopeUntangleArrangement(text);
  return analyzeRopeUntangleDifficulty({ board, initialRopes: ropes });
}

describe("analyzeRopeUntangleDifficulty", () => {
  const measuredCases = researchCases.candidates.flatMap(
    ({ board, features, effort }) =>
      features && effort ? [{ board, features, effort }] : [],
  );

  test.each(measuredCases)(
    "特徴と、探索で調べた盤の数が、調査コードと同じになること: $board",
    ({ board, features, effort }) => {
      const analysis = analyze(board);

      expect(analysis).toMatchObject({
        status: "analyzed",
        features: {
          lookaheadMoveCounts: {
            byCrossings: features.lookahead[0],
            byCrossingsAndRopes: features.lookahead[1],
          },
          setAsideMoveCounts: {
            byCrossings: features.setAside[0],
            byCrossingsAndRopes: features.setAside[1],
          },
          lookaheadByObstruction: features.lookaheadByObstruction,
          twoMoveTrialSolvedShare:
            features.twoMoveTrialSolvedShare === null
              ? null
              : expect.closeTo(features.twoMoveTrialSolvedShare, 9),
          solvedByFreeing: features.freeing[0],
          solvedByAnyFreeingOrder: features.freeing[1],
          minimumMoveCount: features.minimumMoveCount,
        },
        effort: {
          solvable: effort.solvable,
          freeing: effort.freeing,
          lookahead: {
            byCrossings: effort.lookahead[0],
            byCrossingsAndRopes: effort.lookahead[1],
          },
          lookaheadByObstruction: effort.lookaheadByObstruction,
          setAside: {
            byCrossings: effort.setAside[0],
            byCrossingsAndRopes: effort.setAside[1],
          },
          shortest: effort.shortest,
        },
      });
    },
  );

  const rejectedCases = [
    [
      "始めから重なりの無い盤",
      "10:16-23-45-78:",
      { status: "invalid", reason: "no-crossing" },
    ],
    [
      "動かせない端のために解けない盤",
      "13:8c-3b-09-25-14-6a:2a",
      { status: "invalid", reason: "unsolvable" },
    ],
  ] as const;

  test.each(rejectedCases)(
    "%sを成立しないと答えること",
    (_, board, expected) => {
      const analysis = analyze(board);

      expect(analysis).toEqual(expected);
    },
  );
});
