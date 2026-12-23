import {
  _private,
  analyzePackingPuzzleDifficulty,
  measurePackingPuzzleReadingWorkload,
} from "@/games/packing-puzzle/problem/difficulty-analysis";
import { tracePackingPuzzleHumanSolve } from "@/games/packing-puzzle/problem/generation/human-solver";
import { createPackingPuzzleReadingBoard } from "@/games/packing-puzzle/problem/generation/reading-board";
import readingCases from "@/games/packing-puzzle/problem/generation/reading-cases.json";
import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";

const { summarizePackingPuzzleReading } = _private;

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
  const summaries = readingCases.cases.map(({ grid }) => summarize(grid));

  test("読み切れない盤面も含めて、固定した値と同じ特徴になること", () => {
    const expected = readingCases.cases.map(({ stuckPieceCount, reading }) => ({
      stuckPieceCount,
      reading,
    }));

    expect(summaries).toEqual(expected);
  });

  test("裏返した盤面でも、読み解く道筋の特徴が変わらないこと", () => {
    const mirrored = solvedCases.map(({ grid }) => summarize(mirrorGrid(grid)));

    expect(mirrored).toEqual(
      summaries.filter(({ stuckPieceCount }) => stuckPieceCount === 0),
    );
  });
});

describe("analyzePackingPuzzleDifficulty", () => {
  // 全部の読み方で読むと1盤面に数百 ms かかるものがあるので、読みの種類が全部残る間隔で間引く。
  const analyzedCases = solvedCases.filter((_, index) => index % 8 === 2);

  test("読み切れる盤面の、ほかの読み方での読みが、固定した値と一致すること", () => {
    const readings = analyzedCases.map(({ grid }) => {
      const analysis = analyzePackingPuzzleDifficulty(
        parsePackingPuzzleGrid(grid),
      );
      return analysis.status === "analyzed"
        ? [analysis.reading.keenDeepestReading, analysis.readAttentively()]
        : null;
    });

    expect(readings).toEqual(
      analyzedCases.map(({ keenDeepestReading, attentiveReadings }) => [
        keenDeepestReading,
        attentiveReadings,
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
