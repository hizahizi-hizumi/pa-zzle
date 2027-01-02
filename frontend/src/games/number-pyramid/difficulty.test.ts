import { assessNumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import {
  referenceProblems,
  unratedReferenceBoards,
} from "@/games/number-pyramid/problem/generation/reference-problems.test-support";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

describe("assessNumberPyramidDifficulty", () => {
  test("調査の期待値と、全問で同じレベルに分類すること", () => {
    const levels = referenceProblems.map(({ clues }) => {
      const assessment = assessNumberPyramidDifficulty(clues);
      return assessment.status === "classified"
        ? Number(assessment.difficulty)
        : assessment.status;
    });

    expect(levels).toEqual(
      referenceProblems.map(({ expected }) => expected.level),
    );
  });

  test("読みだけでは解けない問題を、レベル5に含めず、評価できないとすること", () => {
    const assessments = unratedReferenceBoards.map(
      assessNumberPyramidDifficulty,
    );

    expect(assessments).toEqual(
      unratedReferenceBoards.map(() => ({
        status: "unsupported",
        reason: "requires-trial",
      })),
    );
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
    ["足し引きが長い", [".", ". 9", "10 . .", ". 3 . ."], "calculation-heavy"],
    [
      "3桁の数をいくつも入れる",
      [".", ". 97", "52 . .", ". . . .", ". . . . .", "8 . . . . ."],
      "three-digit-cells",
    ],
    [
      "数え方でレベルが変わる",
      [".", "15 15", ". . .", "3 . . ."],
      "reading-dependent",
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
