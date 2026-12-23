import {
  analyzePackingPuzzleDifficulty,
  measurePackingPuzzleReadingWorkload,
  summarizePackingPuzzleReading,
} from "@/games/packing-puzzle/problem/difficulty-analysis";
import { tracePackingPuzzleHumanSolve } from "@/games/packing-puzzle/problem/generation/human-solver";
import { createPackingPuzzleReadingBoard } from "@/games/packing-puzzle/problem/generation/reading-board";
import researchCases from "@/games/packing-puzzle/problem/generation/research-difficulty-cases.json";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";

const readableCases = researchCases.cases.flatMap(
  ({ grid, reading, ...rest }) =>
    grid === undefined || reading === undefined
      ? []
      : [{ ...rest, grid, reading }],
);
const solvedCases = readableCases.filter(
  ({ outcome }) => outcome !== "unsupported",
);

function mirrorGrid(grid: string): string {
  return grid
    .split("/")
    .map((row) => [...row].reverse().join(""))
    .join("/");
}

describe("summarizePackingPuzzleReading", () => {
  test("読み切れない盤面も含めて、調査の読むモデルと同じ特徴になること", () => {
    const summaries = readableCases.map(({ grid }) => {
      const board = createPackingPuzzleReadingBoard(
        parsePackingPuzzleGrid(grid),
      );
      const trace = tracePackingPuzzleHumanSolve(board);
      return {
        stuckPieceCount: trace.stuckPieceCount,
        reading: summarizePackingPuzzleReading(trace, board.pieceCount),
      };
    });

    expect(summaries).toEqual(
      readableCases.map(({ stuckPieceCount, reading }) => ({
        stuckPieceCount,
        reading: expect.objectContaining(reading),
      })),
    );
  });
});

describe("analyzePackingPuzzleDifficulty", () => {
  test("誤りの期待値と、1個ずつ置いて数えた2手先以上の回数が、調査と一致すること", () => {
    const analyses = solvedCases.map(({ grid }) =>
      analyzePackingPuzzleDifficulty(parsePackingPuzzleGrid(grid)),
    );

    expect(analyses).toEqual(
      solvedCases.map(({ expectedMistakeCount, sequentialDeepStepCount }) =>
        expect.objectContaining({
          status: "analyzed",
          expectedMistakeCount,
          // 調査は、レベル4に当たりうる盤面だけで数えている。
          ...(sequentialDeepStepCount !== null && {
            reading: expect.objectContaining({ sequentialDeepStepCount }),
          }),
        }),
      ),
    );
  });

  const statusCases = [
    [
      "答えが2つある格子",
      "AAAA/BBBC/BBBC/CCCC",
      { status: "invalid", reason: "multiple-solutions" },
    ],
    [
      "3手先まで読んでも置き場所を絞れない格子",
      readableCases.find(({ outcome }) => outcome === "unsupported")!.grid,
      { status: "unsupported" },
    ],
  ] as const;

  test.each(statusCases)(
    "%sを、評価できない理由で返すこと",
    (_, grid, expected) => {
      const analysis = analyzePackingPuzzleDifficulty(
        parsePackingPuzzleGrid(grid),
      );

      expect(analysis).toEqual(expected);
    },
  );

  test("裏返した盤面でも、読み解く道筋の特徴が変わらないこと", () => {
    const readings = solvedCases.map(({ grid }) =>
      [grid, mirrorGrid(grid)].map((rows) => {
        const analysis = analyzePackingPuzzleDifficulty(
          parsePackingPuzzleGrid(rows),
        );
        return analysis.status === "analyzed"
          ? { ...analysis.reading, sequentialDeepStepCount: undefined }
          : null;
      }),
    );

    expect(readings.map(([, mirrored]) => mirrored)).toEqual(
      readings.map(([original]) => original),
    );
  });
});

describe("measurePackingPuzzleReadingWorkload", () => {
  test("評価できない格子には null を返すこと", () => {
    const workload = measurePackingPuzzleReadingWorkload("AAAA/BBBC/BBBC/CCCC");

    expect(workload).toBeNull();
  });
});
