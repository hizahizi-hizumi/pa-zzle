import {
  assessNumberPyramidDifficulty,
  findNumberPyramidReadingLevel,
} from "@/games/number-pyramid/difficulty";
import { analyzeNumberPyramidReading } from "@/games/number-pyramid/problem/difficulty-analysis";
import {
  referenceProblems,
  referenceReadingLimits,
} from "@/games/number-pyramid/problem/generation/reference-problems.test-support";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

describe("findNumberPyramidReadingLevel", () => {
  test("調査の数え方で読むと、期待値と全問で同じレベルになること", () => {
    const levels = referenceProblems.map(({ clues }) => {
      const analysis = analyzeNumberPyramidReading(
        clues,
        referenceReadingLimits,
      );
      return analysis.status === "analyzed"
        ? Number(findNumberPyramidReadingLevel(analysis.features))
        : analysis.status;
    });

    expect(levels).toEqual(
      referenceProblems.map(({ expected }) => expected.level),
    );
  });
});

describe("assessNumberPyramidDifficulty", () => {
  const levelCases = [
    [
      "足し引きの後に、3段までの読みが1回要る",
      ["36", "22 .", ". . .", "8 . . 1"],
      "1",
    ],
    [
      "3段までの読みが2回要る",
      [".", ". .", "27 . 19", ". . . .", "3 . . . ."],
      "2",
    ],
    [
      "2つの数を合わせる読みが3回要る",
      ["157", ". .", "59 . .", ". . . .", ". 17 . . .", ". . . . . ."],
      "5",
    ],
  ] as const;

  test.each(levelCases)("%s問題を、レベルに分類すること", (_, rows, level) => {
    const assessment = assessNumberPyramidDifficulty(
      parseNumberPyramidBoard(rows),
    );

    expect(assessment).toMatchObject({
      status: "classified",
      difficulty: level,
    });
  });

  const recountedCases = [
    [
      "2回目の読みが、空きが1マスだけ残る計算になる",
      ["92", ". .", ". . 19", ". . . .", "4 . . . 6"],
      1,
    ],
    [
      "隣り合う2マスの和が、並べた組のどれでも同じになる",
      [".", ". 57", "24 . .", ". . . .", ". . . . 2"],
      2,
    ],
  ] as const;

  test.each(recountedCases)(
    "%s問題は、数え方で回数が減るので、提供範囲外とすること",
    (_, rows, readingCount) => {
      const assessment = assessNumberPyramidDifficulty(
        parseNumberPyramidBoard(rows),
      );

      expect(assessment).toMatchObject({
        status: "out-of-range",
        features: { readingCount },
      });
    },
  );

  test("読みだけでは解けない問題を、レベル5に含めず、評価できないとすること", () => {
    const assessment = assessNumberPyramidDifficulty(
      parseNumberPyramidBoard([
        ".",
        ". .",
        ". . 34",
        "19 . 15 .",
        ". . . . .",
        ". . 4 . . .",
      ]),
    );

    expect(assessment).toEqual({
      status: "unsupported",
      reason: "requires-trial",
    });
  });

  const invalidCases = [
    ["答えが無い", ["8", "9 .", ". . ."], "no-answer"],
    ["答えがいくつもある", ["8", ". .", ". . ."], "multiple-answers"],
  ] as const;

  test.each(invalidCases)(
    "%s問題を、成立しないとすること",
    (_, rows, reason) => {
      const assessment = assessNumberPyramidDifficulty(
        parseNumberPyramidBoard(rows),
      );

      expect(assessment).toEqual({ status: "invalid", reason });
    },
  );

  const outOfRangeCases = [
    ["足し引きだけで解ける", [".", "20 .", "13 . 10", ". . . 7"], "too-easy"],
    [
      "空きの数が、下の段のマスの数と同じ",
      ["21", "8 13", "3 5 8", ". . . ."],
      "repeated-layout",
    ],
    ["足し引きが長い", [".", ". 9", "10 . .", ". 3 . ."], "calculation-heavy"],
    [
      "3桁の数をいくつも入れる",
      [".", "112 .", ". . 58", ". . . .", ". . . . .", ". 8 . . . ."],
      "three-digit-cells",
    ],
    [
      "数え方でレベルが変わる",
      [".", "15 15", ". . .", "3 . . ."],
      "reading-dependent",
    ],
    [
      "並べた組の行を残して別の数で消すと、レベル4の回数を下回る",
      ["183", ". .", ". . .", ". . 23 .", ". . . . .", ". 3 . . . 4"],
      "reading-dependent",
    ],
    [
      "3段目までの数だけを書き出しても、レベル3の回数で解ける",
      ["79", ". .", ". . 17", "15 . . .", ". . . . 6"],
      "reading-dependent",
    ],
    [
      "2つの数を合わせずに、レベル5の回数で解ける",
      ["178", ". .", "56 . .", ". . . .", ". 14 . . 7", ". . . . . ."],
      "reading-dependent",
    ],
    [
      "レベル4の読みが要る、下の段が5マスの",
      [".", "55 .", ". . 14", ". 17 . .", ". . . . ."],
      "unlisted-combination",
    ],
    [
      "空きが1マスだけ残る計算も1回の読みと数えると、レベルが上がる",
      [".", ". 54", "13 . .", ". . . .", ". . 7 . ."],
      "reading-dependent",
    ],
    [
      "1回の読みで当てはめる数が100を超える",
      ["172", ". .", ". . 45", ". . . .", ". 12 . . .", "1 . . . . ."],
      "too-many-tries",
    ],
    [
      "レベルごとの基準に当たる組み合わせが無い",
      ["45", ". .", "12 . .", "4 . . ."],
      "unlisted-combination",
    ],
  ] as const;

  test.each(outOfRangeCases)(
    "%s問題を、提供範囲外とすること",
    (_, rows, reason) => {
      const assessment = assessNumberPyramidDifficulty(
        parseNumberPyramidBoard(rows),
      );

      expect(assessment).toMatchObject({ status: "out-of-range", reason });
    },
  );
});
