import {
  carriesOnes,
  createMatchstickPoolCandidate,
  findPreferredSwappedStart,
  getCalculationKey,
  getEquationKey,
} from "@/games/matchstick/problem/generation/equation-similarity";
import { evaluateMatchstickCandidate } from "@/games/matchstick/problem/generator";

describe("getEquationKey", () => {
  const keyCases = [
    ["足す順を入れ替えた式", "3+4-2=5", "4+3-2=5", true],
    ["左右を入れ替えた式", "3+4=7", "7=3+4", true],
    ["引く数を移した式", "7-3=4", "7=3+4", false],
    ["引く数を入れ替えた式", "7-3=4", "7-4=3", false],
  ] as const;

  test.each(keyCases)(
    "%sと同じ鍵になるかを見分けること",
    (_, equation, other, expected) => {
      const same = getEquationKey(equation) === getEquationKey(other);

      expect(same).toBe(expected);
    },
  );
});

describe("getCalculationKey", () => {
  test("引く数を移しただけの式を、同じ計算とみなすこと", () => {
    const keys = ["15-8=7", "7+8=15", "15-7=8"].map(getCalculationKey);

    expect(new Set(keys).size).toBe(1);
  });
});

describe("carriesOnes", () => {
  const carryCases = [
    ["7+8=15", true],
    ["15-8=7", true],
    ["12+7=19", false],
    ["19=12+7", false],
  ] as const;

  test.each(carryCases)(
    "%s で繰り上がるかは %s とすること",
    (equation, expected) => {
      const carries = carriesOnes(equation);

      expect(carries).toBe(expected);
    },
  );
});

describe("findPreferredSwappedStart", () => {
  const swapCases = [
    ["小さい数が先の問題は、残す方なので返さない", "3+8=5", "3+6=9", null],
    ["大きい数が先の問題は、入れ替えた式を返す", "8+3=5", "6+3=9", "3+8=5"],
    [
      "けた数の少ない数が先の問題は、入れ替えた式を返す",
      "1+52=50",
      "1+52=53",
      "52+1=50",
    ],
    [
      "答えが引き算の問題は、入れ替えられないので返さない",
      "8+2=5",
      "8-2=6",
      null,
    ],
  ] as const;

  test.each(swapCases)(
    "%sこと",
    (_, startEquation, answerEquation, expected) => {
      const swapped = findPreferredSwappedStart({
        startEquation,
        answerEquation,
      });

      expect(swapped).toBe(expected);
    },
  );
});

describe("createMatchstickPoolCandidate", () => {
  test("字の変わり方・式の並び・記号の変わり方をまとめること", () => {
    const result = evaluateMatchstickCandidate("5+18=68", 2);
    const candidate =
      result.status === "accepted"
        ? createMatchstickPoolCandidate(result.candidate)
        : null;

    expect(candidate).toMatchObject({
      answerEquation: "5+78=83",
      changes: ["17", "68", "83"],
      shape: "d+dd=dd",
      operatorChangeKey: "none",
      carries: true,
    });
  });
});
