import {
  isCorrectLenientEquation,
  listLenientMatchstickSolutions,
  listPlainMatchstickEquations,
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

describe("listPlainMatchstickEquations", () => {
  const plainCases = [
    ["棒を足すだけになる式を除く", "5-1=5", "6-1=5", false],
    [
      "ちょうど1本を動かして、ふつうの形だけで書ける式を含める",
      "9-1=5",
      "6-1=5",
      true,
    ],
    ["上の棒が無い6を使わないと書けない式を除く", "5+1=6", "9+1=6", false],
    ["0で始まる数の入った式を除く", "66-5=1", "06-5=1", false],
  ] as const;

  test.each(plainCases)("%sこと", (_, startEquation, equation, expected) => {
    const equations = listPlainMatchstickEquations(startEquation, 1);

    expect(equations.includes(equation)).toBe(expected);
  });
});

describe("listLenientMatchstickSolutions", () => {
  const lenientCases = [
    ["記号が消えて数がつながる", "1-9=15", "19=19"],
    ["「＝」が2つ並ぶ", "3-3=9", "3=3=3"],
    ["上半分の小さい四角を0と読む", "2-4=3", "2-0=2"],
    ["下半分の小さい四角を0と読む", "1-2=7", "7-0=7"],
    ["棒が1本の字を1と読む", "2+1=1", "0+1=1"],
    ["上半分の小さい7を7と読む", "4-3=7", "9-2=7"],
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
