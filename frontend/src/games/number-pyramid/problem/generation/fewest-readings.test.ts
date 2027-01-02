import { numberPyramidReadingLimits } from "@/games/number-pyramid/problem/difficulty-analysis";
import { solvesNumberPyramidWithFewerReadings } from "@/games/number-pyramid/problem/generation/fewest-readings";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

describe("solvesNumberPyramidWithFewerReadings", () => {
  const singleNumberCases = [
    [
      "3段上の数でも空きが1マスだけ残る計算を使うと、1回の読みで解ける",
      [".", "18 .", ". . 17", ". . . .", "4 . . 5 ."],
      2,
      true,
    ],
    [
      "いちばん上の数に合う組を並べ、残した行を別の数で消すと、1回の読みで解ける",
      ["183", ". .", ". . .", ". . 23 .", ". . . . .", ". 3 . . . 4"],
      2,
      true,
    ],
    [
      "計算だけでは解けない",
      ["183", ". .", ". . .", ". . 23 .", ". . . . .", ". 3 . . . 4"],
      1,
      false,
    ],
    [
      "行を残しても、読みが2回要る",
      [".", ". .", "27 . 19", ". . . .", "3 . . . ."],
      2,
      false,
    ],
    ["計算だけで解ける", ["9", ". .", "1 . 4"], 1, true],
  ] as const;

  test.each(singleNumberCases)(
    "%s問題を、正しく見分けること（%j、%i 回より少ない）",
    (_, rows, readingCount, expected) => {
      const solves = solvesNumberPyramidWithFewerReadings(
        parseNumberPyramidBoard(rows),
        readingCount,
        {
          limitsByPatience: [numberPyramidReadingLimits],
          widestScope: "two-numbers",
          looksAtTwoNumbers: false,
          worksOnRows: false,
        },
      );

      expect(solves).toBe(expected);
    },
  );

  test.each([
    [false, false],
    [true, true],
  ])(
    "2つの数の両方に合う組の行を残すか（%s）で、読みが減る問題を見分けること",
    (listsTwoNumbers, expected) => {
      const clues = parseNumberPyramidBoard([
        "110",
        ". .",
        ". 24 .",
        "24 . . .",
        ". . . . 11",
        ". . . . . .",
      ]);

      const solves = solvesNumberPyramidWithFewerReadings(clues, 3, {
        limitsByPatience: [numberPyramidReadingLimits],
        widestScope: "two-numbers",
        looksAtTwoNumbers: listsTwoNumbers,
        worksOnRows: false,
      });

      expect(solves).toBe(expected);
    },
  );

  const rowWorkCases = [
    [false, false],
    [true, true],
  ] as const;

  test.each(rowWorkCases)(
    "書き出した行に残る数と引き算を、次の読みに使うか（%s）で、読みが減る問題を見分けること",
    (worksOnRows, expected) => {
      const clues = parseNumberPyramidBoard([
        ".",
        ". 75",
        "22 . .",
        ". . . .",
        ". . . . .",
        ". 4 . . . .",
      ]);

      const solves = solvesNumberPyramidWithFewerReadings(clues, 3, {
        limitsByPatience: [numberPyramidReadingLimits],
        widestScope: "two-numbers",
        looksAtTwoNumbers: false,
        worksOnRows,
      });

      expect(solves).toBe(expected);
    },
  );

  const scopeCases = [
    [
      "3段目までの数だけで解ける",
      ["79", ". .", ". . 17", "15 . . .", ". . . . 6"],
      true,
    ],
    [
      "4段より下まで直さないと解けない",
      [".", ". 31", "8 . .", ". . . .", ". . 3 . ."],
      false,
    ],
  ] as const;

  test.each(scopeCases)(
    "%s問題を、2回の読みで解けるかで見分けること（%j）",
    (_, rows, expected) => {
      const solves = solvesNumberPyramidWithFewerReadings(
        parseNumberPyramidBoard(rows),
        3,
        {
          limitsByPatience: [numberPyramidReadingLimits],
          widestScope: "three-rows",
          looksAtTwoNumbers: false,
          worksOnRows: true,
        },
      );

      expect(solves).toBe(expected);
    },
  );
});
