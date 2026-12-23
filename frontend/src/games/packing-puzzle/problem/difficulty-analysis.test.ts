import {
  analyzePackingPuzzleDifficulty,
  measurePackingPuzzleReadingWorkload,
  summarizePackingPuzzleReading,
} from "@/games/packing-puzzle/problem/difficulty-analysis";
import { tracePackingPuzzleHumanSolve } from "@/games/packing-puzzle/problem/generation/human-solver";
import { createPackingPuzzleReadingBoard } from "@/games/packing-puzzle/problem/generation/reading-board";
import readingCases from "@/games/packing-puzzle/problem/generation/reading-cases.json";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";

const solvedCases = readingCases.cases.filter(
  ({ stuckPieceCount }) => stuckPieceCount === 0,
);

function mirrorGrid(grid: string): string {
  return grid
    .split("/")
    .map((row) => [...row].reverse().join(""))
    .join("/");
}

function summarize(grid: string) {
  const board = createPackingPuzzleReadingBoard(parsePackingPuzzleGrid(grid));
  const trace = tracePackingPuzzleHumanSolve(board);
  return {
    stuckPieceCount: trace.stuckPieceCount,
    reading: summarizePackingPuzzleReading(trace, board.pieceCount),
  };
}

describe("summarizePackingPuzzleReading", () => {
  test("読み切れない盤面も含めて、固定した値と同じ特徴になること", () => {
    const summaries = readingCases.cases.map(({ grid }) => summarize(grid));

    expect(summaries).toEqual(
      readingCases.cases.map(({ stuckPieceCount, reading }) => ({
        stuckPieceCount,
        reading,
      })),
    );
  });

  test("裏返した盤面でも、読み解く道筋の特徴が変わらないこと", () => {
    const [original, mirrored] = [
      solvedCases.map(({ grid }) => grid),
      solvedCases.map(({ grid }) => mirrorGrid(grid)),
    ].map((grids) => grids.map(summarize));

    expect(mirrored).toEqual(original);
  });
});

describe("analyzePackingPuzzleDifficulty", () => {
  // 全部の読み方で読むと1盤面に数百 ms かかるものがあるので、1つおきに確かめる。
  const analyzedCases = solvedCases.filter((_, index) => index % 2 === 0);

  test("読み切れる盤面の、ほかの読み方での読みが、固定した値と一致すること", () => {
    const readings = analyzedCases.map(({ grid }) => {
      const analysis = analyzePackingPuzzleDifficulty(
        parsePackingPuzzleGrid(grid),
      );
      return analysis.status === "analyzed"
        ? [
            analysis.reading.keenDeepestReading,
            analysis.unavoidableCellReadings,
          ]
        : null;
    });

    expect(readings).toEqual(
      analyzedCases.map(({ keenDeepestReading, unavoidableCellReadings }) => [
        keenDeepestReading,
        unavoidableCellReadings,
      ]),
    );
  });

  const statusCases = [
    [
      "答えが2つある格子",
      "AAAA/BBBC/BBBC/CCCC",
      { status: "invalid", reason: "multiple-solutions" },
    ],
    [
      "上限まで読んでも置き場所を絞れない格子",
      readingCases.cases.find(({ stuckPieceCount }) => stuckPieceCount > 0)!
        .grid,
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
});

describe("measurePackingPuzzleReadingWorkload", () => {
  test("評価できない格子には null を返すこと", () => {
    const workload = measurePackingPuzzleReadingWorkload("AAAA/BBBC/BBBC/CCCC");

    expect(workload).toBeNull();
  });
});
