import {
  isCorrectLenientEquation,
  listLenientMatchstickSolutions,
  listReadableMatchstickEquations,
  readLenientMatchstickCell,
} from "@/games/matchstick/problem/generation/readable-equations";
import { listTextsByMovingSticks } from "@/games/matchstick/problem/generation/stick-moves";
import {
  createMatchstickBoard,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";

const startEquations = ["7+1=2", "1-10=8", "1+2=2-4", "5-51=55"] as const;

describe("listReadableMatchstickEquations", () => {
  test.each(startEquations)(
    "%s から、棒を1本ずつ動かして試したときに書ける式と、同じ式を並べること",
    (startEquation) => {
      const equations = listReadableMatchstickEquations(startEquation, 2);

      const moved = listTextsByMovingSticks(
        createMatchstickBoard(startEquation),
        2,
        (cell) => readMatchstickEquation([cell]),
      ).map((texts) =>
        [...texts].filter((text) => text.split("=").length === 2).sort(),
      );
      expect(equations.map((texts) => texts.toSorted())).toEqual(moved);
    },
  );
});

describe("listLenientMatchstickSolutions", () => {
  const lenientCases = [
    ["記号が消えて数がつながる", "1-9=15", "19=19"],
    ["「＝」が2つ並ぶ", "3-3=9", "3=3=3"],
  ] as const;

  test.each(startEquations)(
    "%s から、棒を1本ずつ動かして試したときに正しいと読める並びと、同じ並びを返すこと",
    (startEquation) => {
      const solutions = listLenientMatchstickSolutions(startEquation, 2);

      const moved = listTextsByMovingSticks(
        createMatchstickBoard(startEquation),
        2,
        readLenientMatchstickCell,
      ).flatMap((texts) => [...texts].filter(isCorrectLenientEquation));
      expect([...solutions].sort()).toEqual([...new Set(moved)].sort());
    },
  );

  test.each(lenientCases)(
    "%s読み方の答えも返すこと",
    (_, startEquation, expected) => {
      const solutions = listLenientMatchstickSolutions(startEquation, 2);

      expect([...solutions]).toContain(expected);
    },
  );
});

describe("isCorrectLenientEquation", () => {
  const readingCases = [
    ["05+3=8", true],
    ["-1+3=2", true],
    ["3=3=3", true],
    ["3=3=4", false],
    ["3+=3", false],
    ["33", false],
  ] as const;

  test.each(readingCases)(
    "%s が正しいと読めるかは %s とすること",
    (text, expected) => {
      const correct = isCorrectLenientEquation(text);

      expect(correct).toBe(expected);
    },
  );
});
