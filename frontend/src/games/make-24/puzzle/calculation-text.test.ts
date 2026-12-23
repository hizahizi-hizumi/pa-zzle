import { describeMake24Calculation } from "@/games/make-24/puzzle/calculation-text";
import { createMake24Card } from "@/games/make-24/puzzle/cards";
import { createMake24Rational } from "@/games/make-24/puzzle/rational";

function createCard(numerator: number, denominator = 1) {
  return {
    ...createMake24Card(1),
    value: createMake24Rational(numerator, denominator),
  };
}

describe("describeMake24Calculation", () => {
  test.each([
    {
      name: "引き算",
      cards: [createCard(2), createCard(5)],
      operator: "subtract",
      expected: { operation: "2−5", result: "−3" },
    },
    {
      name: "マイナスを後に使う式",
      cards: [createCard(2), createCard(-5)],
      operator: "subtract",
      expected: { operation: "2−(−5)", result: "7" },
    },
    {
      name: "分数で割る式",
      cards: [createCard(2), createCard(1, 3)],
      operator: "divide",
      expected: { operation: "2÷(1/3)", result: "6" },
    },
    {
      name: "分数になる式",
      cards: [createCard(2), createCard(3)],
      operator: "divide",
      expected: { operation: "2÷3", result: "2/3" },
    },
    {
      name: "0で割る式",
      cards: [createCard(2), createCard(0)],
      operator: "divide",
      expected: { operation: "2÷0", result: null },
    },
  ] as const)(
    "$nameを、読み違えない形で書くこと",
    ({ cards, operator, expected }) => {
      const text = describeMake24Calculation(cards, {
        firstIndex: 0,
        operator,
        secondIndex: 1,
      });

      expect(text).toEqual(expected);
    },
  );

  test("札の無い場所を使う手には、式を返さないこと", () => {
    const text = describeMake24Calculation([createCard(2), null], {
      firstIndex: 0,
      operator: "add",
      secondIndex: 1,
    });

    expect(text).toBeNull();
  });
});
