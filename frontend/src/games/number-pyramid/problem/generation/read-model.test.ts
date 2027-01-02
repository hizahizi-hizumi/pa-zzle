import {
  analyzeNumberPyramidReading,
  countNumberPyramidReadings,
  numberPyramidReadingLimits,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import {
  type NumberPyramidReadingKind,
  type NumberPyramidReadingScope,
  readNumberPyramid,
} from "@/games/number-pyramid/problem/generation/read-model";
import {
  referenceProblems,
  referenceReadingLimits,
  unratedReferenceBoards,
} from "@/games/number-pyramid/problem/generation/reference-problems.test-support";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

const referenceScopeNames = {
  sums: "足し引き",
  middle: "2回足す",
  pairs: "組",
  "three-rows": "3段を開く",
  "four-rows": "4段を開く",
  "all-rows": "5段以上を開く",
  "two-numbers": "2つの数",
} as const satisfies Record<NumberPyramidReadingScope, string>;

const referenceKindNames = {
  substitution: "2回足す",
  pairs: "組",
  openings: "開く",
  "two-numbers": "2つの数",
} as const satisfies Record<NumberPyramidReadingKind, string>;

describe("readNumberPyramid", () => {
  test("要る読みの範囲・読みの中身・足し引きの数・打ち切りの数が、調査の期待値と全問で一致すること", () => {
    const results = referenceProblems.map(({ clues }) => {
      const analysis = analyzeNumberPyramidReading(
        clues,
        referenceReadingLimits,
      );
      if (analysis.status !== "analyzed") {
        return analysis;
      }
      const { features, reading } = analysis;
      return {
        need: referenceScopeNames[features.scope],
        readCount: features.readingCount,
        reads: reading.steps.flatMap(({ stall }) =>
          stall === null
            ? []
            : [
                [
                  referenceKindNames[stall.kind],
                  stall.roundCount,
                  stall.listingCount,
                  stall.decidedCellCount,
                ],
              ],
        ),
        sums: reading.sumRuns,
        overCap: reading.overLimitCount,
      };
    });

    expect(results).toEqual(
      referenceProblems.map(
        ({ expected: { need, readCount, reads, sums, overCap } }) => ({
          need,
          readCount,
          reads,
          sums,
          overCap,
        }),
      ),
    );
  });

  test("調査で評価できないとした問題は、どの範囲の読みでも解けないこと", () => {
    const solved = unratedReferenceBoards.map(
      (clues) =>
        readNumberPyramid(clues, "two-numbers", referenceReadingLimits).solved,
    );

    expect(solved).toEqual(unratedReferenceBoards.map(() => false));
  });

  const scopeCases = [
    ["足し引きだけ", "sums", ["8", "3 .", ". 1 ."], true],
    ["足し引きだけ", "sums", ["9", ". .", "1 . 4"], false],
    ["真ん中を2回足す読み", "middle", ["9", ". .", "1 . 4"], true],
  ] as const;

  test.each(scopeCases)(
    "%sで解けるかを、正しく答えること（%s %j）",
    (_, scope, rows, expected) => {
      const { solved } = readNumberPyramid(
        parseNumberPyramidBoard(rows),
        scope,
        numberPyramidReadingLimits,
      );

      expect(solved).toBe(expected);
    },
  );

  const countingCases = [
    [
      "3段以上うえの数でも、空きが1マスだけ残れば、読みではなく計算とすること",
      ["92", ". .", ". . 19", ". . . .", "4 . . . 6"],
      { calculatesSubstitutions: false, readsNeighborSums: true },
    ],
    [
      "並べた組のどれでも隣どうしの和が同じなら、その上のマスも同じ読みで決めること",
      [".", ". 57", "24 . .", ". . . .", ". . . . 2"],
      { calculatesSubstitutions: true, readsNeighborSums: false },
    ],
  ] as const;

  test.each(countingCases)("%s", (_, rows, counting) => {
    const clues = parseNumberPyramidBoard(rows);
    const [readingCount, recounted] = [
      numberPyramidReadingLimits,
      { ...numberPyramidReadingLimits, ...counting },
    ].map((limits) =>
      countNumberPyramidReadings(readNumberPyramid(clues, "all-rows", limits)),
    );

    expect(recounted! - readingCount!).toBe(1);
  });
});
