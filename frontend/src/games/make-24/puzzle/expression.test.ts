import {
  createMake24Cards,
  listRemainingMake24Cards,
  type Make24Card,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  formatMake24Expression,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import {
  type Make24Operator,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";

type Fraction = readonly [numerator: bigint, denominator: bigint];

/** 実装の計算を使わず、書かれた式を左から読んで約分せずに計算する。0で割る式には null を返す。 */
function evaluateWrittenExpression(text: string): Fraction | null {
  const tokens = text.match(/\d+|[+−×÷()]/g) ?? [];
  let position = 0;

  function readOperand(): Fraction {
    const token = tokens[position++];
    if (token !== "(") {
      return [BigInt(token ?? ""), 1n];
    }
    const value = readSum();
    position += 1;
    return value;
  }

  function readProduct(): Fraction {
    let [numerator, denominator] = readOperand();
    while (tokens[position] === "×" || tokens[position] === "÷") {
      const divides = tokens[position++] === "÷";
      const [top, bottom] = readOperand();
      numerator *= divides ? bottom : top;
      denominator *= divides ? top : bottom;
    }
    return [numerator, denominator];
  }

  function readSum(): Fraction {
    let [numerator, denominator] = readProduct();
    while (tokens[position] === "+" || tokens[position] === "−") {
      const sign = tokens[position++] === "−" ? -1n : 1n;
      const [top, bottom] = readProduct();
      numerator = numerator * bottom + sign * top * denominator;
      denominator *= bottom;
    }
    return [numerator, denominator];
  }

  const [numerator, denominator] = readSum();
  return denominator === 0n ? null : [numerator, denominator];
}

function writesValueOf(text: string, { value }: Make24Card): boolean {
  const written = evaluateWrittenExpression(text);
  return (
    written !== null &&
    written[0] * BigInt(value.denominator) ===
      BigInt(value.numerator) * written[1]
  );
}

function listFinalCards(cards: Make24Cards): Make24Card[] {
  const [card, ...others] = listRemainingMake24Cards(cards);
  if (card !== undefined && others.length === 0) {
    return [card];
  }
  return cards.flatMap((_, firstIndex) =>
    cards.flatMap((_, secondIndex) =>
      make24Operators.flatMap((operator) => {
        const result = combineMake24Cards(cards, {
          firstIndex,
          operator,
          secondIndex,
        });
        return result.status === "combined" ? listFinalCards(result.cards) : [];
      }),
    ),
  );
}

function listTextsWithoutOneParenthesisPair(text: string): string[] {
  return Array.from(text).flatMap((character, start) => {
    if (character !== "(") {
      return [];
    }
    let depth = 0;
    let end = start;
    do {
      depth += text[end] === "(" ? 1 : text[end] === ")" ? -1 : 0;
      end += 1;
    } while (depth > 0);
    return [
      text.slice(0, start) + text.slice(start + 1, end - 1) + text.slice(end),
    ];
  });
}

function toOperation(
  left: Make24Expression | number,
  operator: Make24Operator,
  right: Make24Expression | number,
): Make24Expression {
  function toExpression(operand: Make24Expression | number): Make24Expression {
    return typeof operand === "number"
      ? { kind: "number", value: operand }
      : operand;
  }
  return {
    kind: "operation",
    left: toExpression(left),
    operator,
    right: toExpression(right),
  };
}

describe("formatMake24Expression", () => {
  const cases = [
    [
      "(9−5)×2×3",
      toOperation(
        toOperation(9, "subtract", 5),
        "multiply",
        toOperation(2, "multiply", 3),
      ),
    ],
    ["8+9−5", toOperation(8, "add", toOperation(9, "subtract", 5))],
    ["8−(9−5)", toOperation(8, "subtract", toOperation(9, "subtract", 5))],
    ["8×9÷4", toOperation(8, "multiply", toOperation(9, "divide", 4))],
    [
      "8÷(3−8÷3)",
      toOperation(
        8,
        "divide",
        toOperation(3, "subtract", toOperation(8, "divide", 3)),
      ),
    ],
  ] as const;

  test.each(cases)("%s と書くこと", (expected, expression) => {
    const text = formatMake24Expression(expression);

    expect(text).toBe(expected);
  });

  describe("4つの数を合わせるすべての作り方の場合", () => {
    // 0・マイナス・分数・0での割り算が途中に出る組。
    const cardsThroughZero = listFinalCards(createMake24Cards([1, 5, 5, 13]));
    // 括弧を外した式の値が偶然に一致しないよう、大きな素数にする。
    const cardsOfPrimes = listFinalCards(
      createMake24Cards([101, 211, 307, 401]),
    );

    test("書いた式を読んで計算した値が、できた札の数と一致すること", () => {
      const mismatched = [...cardsThroughZero, ...cardsOfPrimes].filter(
        (card) => !writesValueOf(formatMake24Expression(card.expression), card),
      );

      expect(mismatched).toEqual([]);
    });

    test("どの括弧も、外すと値が変わること", () => {
      const redundant = cardsOfPrimes.filter((card) =>
        listTextsWithoutOneParenthesisPair(
          formatMake24Expression(card.expression),
        ).some((text) => writesValueOf(text, card)),
      );

      expect(redundant).toEqual([]);
    });
  });
});
