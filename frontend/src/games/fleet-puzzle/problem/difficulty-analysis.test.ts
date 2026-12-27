import {
  analyzeFleetPuzzleDifficulty,
  createFleetPuzzleSolveWorkload,
} from "@/games/fleet-puzzle/problem/difficulty-analysis";
import researchCases from "@/games/fleet-puzzle/problem/generation/research-difficulty-cases.json";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";

function analyze(encodedBoard: string) {
  return analyzeFleetPuzzleDifficulty({
    board: parseFleetPuzzleBoard(encodedBoard),
  });
}

const analyzedCases = researchCases.cases.flatMap(
  ({ source, board, features }) => {
    if (features === null) {
      return [];
    }
    const { shownShipCellCount, entryRatio, narrowestTrialRatio, ...counts } =
      features;
    return [
      {
        source,
        board,
        scale: { shownShipCellCount },
        reading: {
          ...counts,
          entryRatio: expect.closeTo(entryRatio, 2),
          narrowestTrialRatio:
            narrowestTrialRatio === null
              ? null
              : expect.closeTo(narrowestTrialRatio, 3),
        },
      },
    ];
  },
);

describe("analyzeFleetPuzzleDifficulty", () => {
  test.each(analyzedCases)(
    "調査と同じ特徴になること（$source）",
    ({ board, scale, reading }) => {
      const analysis = analyze(board);

      expect(analysis).toMatchObject({ status: "analyzed", scale, reading });
    },
  );

  test("答えが2つある盤面を、成り立たない盤面とすること", () => {
    const analysis = analyze("4x4|211|1111|1111|................");

    expect(analysis).toEqual({ status: "invalid", reason: "not-unique" });
  });
});

describe("createFleetPuzzleSolveWorkload", () => {
  test("見えていないマスの数と、要った読みの回数を返すこと", () => {
    const analysis = analyze(
      "6x6|322111|401311|213202|............~.......L...............",
    );

    const workload =
      analysis.status === "analyzed"
        ? createFleetPuzzleSolveWorkload(analysis)
        : null;

    expect(workload).toEqual({
      hiddenCellCount: 34,
      stallCount: 1,
      fleetReadingCount: 1,
      lookaheadCount: 0,
      deepLookaheadCount: 0,
    });
  });
});
