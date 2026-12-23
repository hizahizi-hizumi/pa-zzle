import researchCases from "@/games/line-connect/problem/generation/research-cases.json";
import {
  createLineConnectBoardForms,
  isSimilarLineConnectBoard,
  type LineConnectBoardDistance,
  type LineConnectSolvedBoard,
  measureLineConnectDistance,
} from "@/games/line-connect/problem/generation/similarity";

type ResearchCase = (typeof researchCases.cases)[number];

function toSolvedBoard({ rows, lines }: ResearchCase): LineConnectSolvedBoard {
  return { width: rows[0]!.length, height: rows.length, lines };
}

function measure(
  left: LineConnectSolvedBoard,
  right: LineConnectSolvedBoard,
): LineConnectBoardDistance {
  return measureLineConnectDistance(
    createLineConnectBoardForms(left),
    createLineConnectBoardForms(right),
  );
}

const casesWithNearest = researchCases.cases.flatMap((researchCase) =>
  researchCase.nearest
    ? [{ ...researchCase, nearest: researchCase.nearest }]
    : [],
);

describe("measureLineConnectDistance", () => {
  test.each(casesWithNearest)(
    "いちばん近い問題との距離が、調査と同じになること（$source）",
    ({ nearest, ...researchCase }) => {
      const other = researchCases.cases.find(
        ({ source }) => source === nearest.source,
      )!;

      const distance = measure(
        toSolvedBoard({ ...researchCase, nearest }),
        toSolvedBoard(other),
      );

      expect(distance).toEqual({
        differentPairCount: nearest.differentPairCount,
        differentLineRatio: expect.closeTo(nearest.differentLineRatio, 5),
      });
    },
  );

  const orientations = [
    ["左右に裏返した", (row: number, column: number) => [row, 4 - column]],
    ["上下に裏返した", (row: number, column: number) => [4 - row, column]],
    ["縦横を入れ替えた", (row: number, column: number) => [column, row]],
    ["90度回した", (row: number, column: number) => [column, 4 - row]],
  ] as const;

  test.each(orientations)("%s盤面との距離が0になること", (_, toPosition) => {
    const square = toSolvedBoard(
      researchCases.cases.find(
        ({ rows }) => rows.length === 5 && rows[0]!.length === 5,
      )!,
    );
    const oriented = {
      ...square,
      lines: square.lines.map((line) =>
        line.map((cell) => {
          const [row, column] = toPosition(Math.floor(cell / 5), cell % 5);
          return row! * 5 + column!;
        }),
      ),
    };

    const distance = measure(square, oriented);

    expect(distance).toEqual({ differentPairCount: 0, differentLineRatio: 0 });
  });
});

describe("isSimilarLineConnectBoard", () => {
  const cases = [
    ["丸の組が2組だけ違う問題", 2, 0.5, true],
    ["答えの線が1割だけ違う問題", 5, 0.1, true],
    ["丸の組も答えの線も違う問題", 3, 0.11, false],
  ] as const;

  test.each(cases)(
    "%sを判定すること",
    (_, differentPairCount, differentLineRatio, expected) => {
      const similar = isSimilarLineConnectBoard({
        differentPairCount,
        differentLineRatio,
      });

      expect(similar).toBe(expected);
    },
  );
});
