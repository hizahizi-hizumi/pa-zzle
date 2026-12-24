import { formatMake24Expression } from "@/games/make-24/puzzle/expression";
import {
  countMissingMake24FormulaCloses,
  evaluateMake24Formula,
} from "@/games/make-24/puzzle/formula-reading";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text.test-support";
import { createMake24Rational } from "@/games/make-24/puzzle/rational";

function write(text: string, awaitsClose = false) {
  return { tokens: parseMake24FormulaText(text), awaitsClose };
}

describe("evaluateMake24Formula", () => {
  test.each([
    ["1+11×13−11", createMake24Rational(133)],
    ["(1+11)×(13−11)", createMake24Rational(24)],
    ["13−11−1−11", createMake24Rational(-10)],
    ["12÷3÷2×5", createMake24Rational(10)],
    ["((13−11)+12)×10", createMake24Rational(140)],
    ["13×(11−(10÷12))", createMake24Rational(793, 6)],
    ["6÷(1−3÷4)", createMake24Rational(24)],
    ["((1))+2+3+4", createMake24Rational(10)],
    ["(1+11)×(13−11", createMake24Rational(24)],
    ["13×(11−(10÷12", createMake24Rational(793, 6)],
  ])("%s を、優先順位とかっこのとおりに計算すること", (text, value) => {
    expect(evaluateMake24Formula(write(text))).toMatchObject({
      status: "valued",
      value,
    });
  });

  test("補ったかっこを含めて、書いた順の式を返すこと", () => {
    const evaluation = evaluateMake24Formula(write("((13−11)×(1+11"));

    expect(
      "expression" in evaluation &&
        formatMake24Expression(evaluation.expression),
    ).toBe("(13−11)×(1+11)");
  });

  test.each([
    ["1÷(3−3)+2", [2, 3, 4, 5, 6]],
    ["4÷0+1+2", [2]],
    ["1÷(2÷(3−3", [5, 6, 7, 8, 9]],
  ])("%s は、0になる割る数の所を示すこと", (text, divisorTokenIndexes) => {
    expect(evaluateMake24Formula(write(text))).toMatchObject({
      status: "division-by-zero",
      divisorTokenIndexes,
    });
  });

  test.each([
    ["空の式", ""],
    ["数が残っている式", "1+11×2"],
    ["数が残っていて形も整わない式", "1+11)×"],
  ])("%s は、途中とすること", (_, text) => {
    expect(evaluateMake24Formula(write(text))).toEqual({
      status: "incomplete",
    });
  });

  test.each([
    ["(1+11)×13)−11", "unmatched-parenthesis", [7]],
    ["3×7+7÷2)", "unmatched-parenthesis", [7]],
    ["()1+2+3+4", "unmatched-parenthesis", [0, 1]],
    ["1+2+3×4(", "missing-operator", [6, 7]],
    ["1 11+13−11", "missing-operator", [0, 1]],
    ["1(2+3)+4", "missing-operator", [0, 1]],
    ["1+×11−13+11", "extra-operator", [1, 2]],
    ["+1+11−13 11", "extra-operator", [0]],
    ["1 2 3+4", "missing-operator", [0, 1, 2]],
  ] as const)(
    "4つの数がそろっても読めない %s は、おかしい所と理由を示すこと",
    (text, reason, tokenIndexes) => {
      const tokens = parseMake24FormulaText(text);

      expect(evaluateMake24Formula({ tokens })).toEqual({
        status: "malformed",
        flaw: { reason, tokenIndexes },
      });
    },
  );
});

describe("閉じる所を選んでいる途中の場合", () => {
  test("4つの数がそろっていても、答え合わせをせず、閉じかっこも補わないこと", () => {
    const formula = write("1×(2+11×2", true);

    expect(evaluateMake24Formula(formula)).toEqual({ status: "incomplete" });
    expect(countMissingMake24FormulaCloses(formula)).toBe(0);
  });

  test("開いたかっこが全部閉じている式は、計算すること", () => {
    const formula = write("(1+11)×(13−11)", true);

    expect(evaluateMake24Formula(formula).status).toBe("valued");
  });
});

describe("countMissingMake24FormulaCloses", () => {
  test.each([
    ["13×(11−(10÷12", 2],
    ["13×(11−(10÷12)", 1],
    ["(1+11)×(13−11)", 0],
    ["(1+11×13", 0],
    ["(1+11×13−11−", 0],
  ])("%s の末尾に足りない閉じかっこを %d 個とすること", (text, count) => {
    expect(countMissingMake24FormulaCloses(write(text))).toBe(count);
  });
});
