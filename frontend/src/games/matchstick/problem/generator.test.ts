import {
  evaluateMatchstickCandidate,
  listWrongMatchstickEquations,
} from "@/games/matchstick/problem/generator";
import { isCorrectMatchstickEquation } from "@/games/matchstick/puzzle/equation";

describe("listWrongMatchstickEquations", () => {
  test("計算の合わない式だけを全部並べ、2けたの数を0から始めないこと", () => {
    const equations = listWrongMatchstickEquations("dd.d=d");

    expect(equations).toHaveLength(17_955);
    expect(equations.some(isCorrectMatchstickEquation)).toBe(false);
    expect(
      equations.every((equation) => /^[1-9]\d[+-]\d=\d$/.test(equation)),
    ).toBe(true);
  });
});

describe("evaluateMatchstickCandidate", () => {
  test("レベルに入る問題を、答えと一緒に採ること", () => {
    const result = evaluateMatchstickCandidate("1-1=8", 1);

    expect(result).toMatchObject({
      status: "accepted",
      candidate: { answerEquation: "7-1=6", difficulty: "1", steady: true },
    });
  });

  const rejectedCases = [
    ["答えが2つ以上ある問題", "1+8=7", 1, "several-answers"],
    ["答えに0が入る問題", "5+6=5", 1, "plain-answer"],
    ["足す2つの数を入れ替えただけの問題", "3+2=3", 1, "swapped-twin"],
  ] as const;

  test.each(rejectedCases)(
    "%sを、理由を付けて外すこと",
    (_, startEquation, moveLimit, expected) => {
      const result = evaluateMatchstickCandidate(startEquation, moveLimit);

      expect(result).toEqual({ status: "rejected", reason: expected });
    },
  );
});
