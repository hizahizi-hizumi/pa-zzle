import {
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import type { Make24FormulaToken } from "@/games/make-24/puzzle/formula";
import {
  convertMake24FormulaTreeToExpression,
  countMissingMake24FormulaCloses,
  evaluateMake24Formula,
  listMake24FormulaCombinations,
} from "@/games/make-24/puzzle/formula-reading";
import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { createMake24Rational } from "@/games/make-24/puzzle/rational";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";

/** 数は、書かれた順に札の場所を割り当てる。 */
function parseTokens(text: string): Make24FormulaToken[] {
  let cardIndex = 0;
  return (text.match(/\d+|[^\d ]/g) ?? []).map((part) => {
    if (part === "(") {
      return { kind: "open" };
    }
    if (part === ")") {
      return { kind: "close" };
    }
    const operator = make24Operators.find(
      (candidate) => make24OperatorSymbols[candidate] === part,
    );
    return operator
      ? { kind: "operator", operator }
      : { kind: "number", cardIndex: cardIndex++, value: Number(part) };
  });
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
    expect(evaluateMake24Formula(parseTokens(text))).toMatchObject({
      status: "valued",
      value,
    });
  });

  test.each(["1÷(3−3)+2", "4÷0+1+2"])("%s は、0で割る式とすること", (text) => {
    expect(evaluateMake24Formula(parseTokens(text))).toEqual({
      status: "division-by-zero",
    });
  });

  test.each([
    ["空の式", ""],
    ["数が残っている式", "1+11×2"],
    ["数が残っていて形も整わない式", "1+11)×"],
  ])("%s は、途中とすること", (_, text) => {
    expect(evaluateMake24Formula(parseTokens(text))).toEqual({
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
      const tokens = parseTokens(text);

      expect(evaluateMake24Formula(tokens)).toEqual({
        status: "malformed",
        flaw: { reason, tokenIndexes },
      });
    },
  );
});

describe("countMissingMake24FormulaCloses", () => {
  test.each([
    ["13×(11−(10÷12", 2],
    ["13×(11−(10÷12)", 1],
    ["(1+11)×(13−11)", 0],
    ["(1+11×13", 0],
    ["(1+11×13−11−", 0],
  ])("%s の末尾に足りない閉じかっこを %d 個とすること", (text, count) => {
    expect(countMissingMake24FormulaCloses(parseTokens(text))).toBe(count);
  });
});

describe("listMake24FormulaCombinations", () => {
  test.each([
    ["(1+11)×(13−11)", [1, 11, 13, 11]],
    ["6÷(1−3÷4)", [6, 1, 3, 4]],
    ["((13−11)×11)+2", [13, 11, 11, 2]],
    ["8−(1−9)×2", [8, 1, 9, 2]],
  ])(
    "%s の手を順に当てると、式と同じ計算の24の札が残ること",
    (text, numbers) => {
      const evaluation = evaluateMake24Formula(parseTokens(text));
      if (evaluation.status !== "valued") {
        throw new Error("値の出る式ではありません");
      }

      const cards = listMake24FormulaCombinations(
        evaluation.tree,
      ).reduce<Make24Cards>((current, combination) => {
        const result = combineMake24Cards(current, combination);
        return result.status === "combined" ? result.cards : current;
      }, createMake24Cards(numbers));

      expect(isMake24Solved(cards)).toBe(true);
      expect(cards.find((card) => card)?.expression).toEqual(
        convertMake24FormulaTreeToExpression(evaluation.tree),
      );
    },
  );
});
