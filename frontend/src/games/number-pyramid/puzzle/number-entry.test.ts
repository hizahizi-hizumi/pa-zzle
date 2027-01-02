import { getNumberPyramidRowRange } from "@/games/number-pyramid/puzzle/board";
import {
  appendNumberPyramidDigit,
  isPartialNumberPyramidNumber,
  NUMBER_PYRAMID_DIGITS,
  type NumberPyramidDigit,
  removeNumberPyramidDigit,
} from "@/games/number-pyramid/puzzle/number-entry";

const rows = [0, 1, 2, 3, 4, 5];

describe("isPartialNumberPyramidNumber", () => {
  const cases = [
    [1, 1, true],
    [1, 3, false],
    [1, 2, false],
    [1, 18, false],
    [3, 7, false],
    [5, 7, true],
    [5, 24, true],
    [5, 25, false],
  ] as const;

  test.each(cases)(
    "下から %s 段上の %s を、書きかけかに %s と答えること",
    (row, value, expected) => {
      const partial = isPartialNumberPyramidNumber(row, value);

      expect(partial).toBe(expected);
    },
  );
});

describe("appendNumberPyramidDigit", () => {
  const enterableNumbers = rows.flatMap((row) => {
    const { minimum, maximum } = getNumberPyramidRowRange(row);
    return Array.from({ length: maximum - minimum + 1 }, (_, offset) => ({
      row,
      value: minimum + offset,
    }));
  });

  test("どの段に入りうる数も、桁の順に押すと、最後の桁でだけ書き終わること", () => {
    const entries = enterableNumbers.map(({ row, value }) => {
      let current: number | null = null;
      const finished: boolean[] = [];
      for (const digit of String(value)) {
        current = appendNumberPyramidDigit(
          row,
          current,
          Number(digit) as NumberPyramidDigit,
        );
        finished.push(
          current !== null && !isPartialNumberPyramidNumber(row, current),
        );
      }
      return { value: current, finishedAt: finished.indexOf(true) + 1 };
    });

    expect(entries).toEqual(
      enterableNumbers.map(({ value }) => ({
        value,
        finishedAt: String(value).length,
      })),
    );
  });

  test("書き終えた数のあとに押すと、新しい数を始めること", () => {
    const value = appendNumberPyramidDigit(1, 12, 1);

    expect(value).toBe(1);
  });

  test.each([
    ["空き", null],
    ["書き終えた数", 12],
  ])("%sのあとの 0 を受けないこと", (_, current) => {
    const value = appendNumberPyramidDigit(1, current, 0);

    expect(value).toBeNull();
  });

  test("キーに 0 から 9 を1つずつ並べること", () => {
    const digits = [...NUMBER_PYRAMID_DIGITS].sort();

    expect(digits).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe("removeNumberPyramidDigit", () => {
  test.each([
    [125, 12],
    [12, 1],
    [1, null],
  ])("%s から最後の桁を消すと %s になること", (value, expected) => {
    const removed = removeNumberPyramidDigit(value);

    expect(removed).toBe(expected);
  });
});
